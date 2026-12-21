import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { configValidationSchema } from '../config/config.validation.js';
import { MailService } from './mail.service.js';

const sendMail = vi.hoisted(() => vi.fn());
vi.mock('nodemailer', () => ({ createTransport: vi.fn(() => ({ sendMail })) }));

const site = 'https://app.example.test';
const settings = {
  NODE_ENV: 'production',
  FRONTEND_URL: site,
  CORS_ORIGIN: site,
  DATABASE_URL: 'postgresql://localhost/disposable',
  UPLOAD_DIR: './test-uploads',
  JWT_ACCESS_SECRET: 'test-access-only',
  JWT_REFRESH_SECRET: 'test-refresh-only',
  GOOGLE_CLIENT_ID: 'test',
  GOOGLE_CLIENT_SECRET: 'test',
  GOOGLE_CALLBACK_URL: site + '/api/auth/google/callback',
  SMTP_HOST: 'smtp.example.test',
  SMTP_PORT: '587',
  SMTP_SECURE: 'false',
  SMTP_REQUIRE_TLS: 'true',
  SMTP_USER: 'user',
  SMTP_PASSWORD: 'test',
  SMTP_FROM: 'sender@example.test',
};
const sink = {
  SMTP_LOCAL_SINK: 'true',
  SMTP_HOST: 'mailpit',
  SMTP_PORT: '1025',
  SMTP_USER: '',
  SMTP_PASSWORD: '',
  SMTP_REQUIRE_TLS: 'false',
};

describe('server configuration', () => {
  it.each([
    { SMTP_PORT: '0' },
    { SMTP_PORT: '465' },
    { SMTP_REQUIRE_TLS: 'false' },
    { SMTP_PASSWORD: '' },
    { SMTP_SECURE: 'true' },
    { SMTP_FROM: 'invalid' },
    { ...sink, SMTP_HOST: 'smtp.example.test' },
    { ...sink, SMTP_PASSWORD: 'test' },
    { FRONTEND_URL: site + '/' },
    { CORS_ORIGIN: site + '/', FRONTEND_URL: site + '/' },
    { GOOGLE_CALLBACK_URL: site + '/auth/google/callback' },
    {
      GOOGLE_CALLBACK_URL:
        'https://other.example.test/api/auth/google/callback',
    },
    {
      FRONTEND_URL: 'http://localhost',
      CORS_ORIGIN: 'http://localhost',
      GOOGLE_CALLBACK_URL: 'http://localhost/api/auth/google/callback',
    },
  ])('rejects invalid configuration %#', (override) => {
    expect(
      configValidationSchema.validate({ ...settings, ...override }).error,
    ).toBeDefined();
  });

  it.each([
    [{}, 587, false, true],
    [
      { SMTP_PORT: '465', SMTP_SECURE: 'true', SMTP_REQUIRE_TLS: 'false' },
      465,
      true,
      false,
    ],
    [sink, 1025, false, false],
  ] as const)(
    'passes typed transport options for case %#',
    async (override, port, secure, requireTLS) => {
      const { value, error } = configValidationSchema.validate({
        ...settings,
        ...override,
      });
      expect(error).toBeUndefined();
      const mail = new MailService(new ConfigService(value));
      const options = vi.mocked(createTransport).mock.lastCall?.[0];
      expect(options).toMatchObject({
        port,
        secure,
        requireTLS,
        ignoreTLS: port === 1025,
      });
      if (port === 1025) expect(options).not.toHaveProperty('auth');
      else expect(options).toHaveProperty('auth.user', 'user');
      await mail.sendMail('test@example.test', 'subject', 'content');
      expect(sendMail).toHaveBeenCalledWith({
        from: settings.SMTP_FROM,
        to: 'test@example.test',
        subject: 'subject',
        text: 'content',
      });
    },
  );
});
