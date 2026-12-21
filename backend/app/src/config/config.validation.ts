import Joi from 'joi';

export const configValidationSchema = Joi.object({
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),

  TRUST_NGINX: Joi.boolean().default(false),
  PORT: Joi.number().port().default(3000),
  NODE_ENV: Joi.string()
    .valid('development', 'test', 'production')
    .default('development'),

  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_REFRESH_SECRET: Joi.string().min(16).required(),

  GOOGLE_CLIENT_ID: Joi.string().required(),
  GOOGLE_CLIENT_SECRET: Joi.string().required(),
  GOOGLE_CALLBACK_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .required(),

  FRONTEND_URL: Joi.string().valid(Joi.ref('CORS_ORIGIN')).required(),
  CORS_ORIGIN: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .custom((value: string, helpers) =>
      new URL(value).origin === value ? value : helpers.error('any.invalid'),
    )
    .required(),
  SMTP_HOST: Joi.string().hostname().required(),
  SMTP_PORT: Joi.number().integer().min(1).max(65535).required(),
  SMTP_SECURE: Joi.boolean().required(),
  SMTP_REQUIRE_TLS: Joi.boolean().required(),
  SMTP_FROM: Joi.string()
    .email({ tlds: { allow: false } })
    .required(),
  SMTP_USER: Joi.string().allow(''),
  SMTP_PASSWORD: Joi.string().allow(''),
  SMTP_LOCAL_SINK: Joi.boolean().default(false),
  UPLOAD_DIR: Joi.string().required(),

  ROOM_CUSTOM_PARAGRAPH_MIN: Joi.number().integer().min(1).default(20),
  ROOM_CUSTOM_PARAGRAPH_MAX: Joi.number()
    .integer()
    .min(Joi.ref('ROOM_CUSTOM_PARAGRAPH_MIN'))
    .default(1000),

  ROOM_MAX_TIME_MIN: Joi.number().integer().min(1).default(15),
  ROOM_MAX_TIME_MAX: Joi.number()
    .integer()
    .min(Joi.ref('ROOM_MAX_TIME_MIN'))
    .default(300),

  ELO_PRIVATE_MATCHES: Joi.boolean().default(false),
}).custom((env, helpers) => {
  const invalid = (message: string) => helpers.message({ custom: message });
  const callback = new URL(env.GOOGLE_CALLBACK_URL);
  if (
    env.GOOGLE_CALLBACK_URL !==
    callback.origin + '/api/auth/google/callback'
  ) {
    return invalid('GOOGLE_CALLBACK_URL must use the API callback route');
  }
  if (
    env.NODE_ENV === 'production' &&
    (!env.FRONTEND_URL.startsWith('https://') ||
      env.GOOGLE_CALLBACK_URL !==
        env.FRONTEND_URL + '/api/auth/google/callback')
  ) {
    return invalid(
      'Production login requires the same HTTPS origin for the site and Google callback',
    );
  }
  if (env.SMTP_LOCAL_SINK) {
    if (
      !['mailpit', 'localhost', '127.0.0.1'].includes(env.SMTP_HOST) ||
      env.SMTP_PORT !== 1025 ||
      env.SMTP_USER ||
      env.SMTP_PASSWORD ||
      env.SMTP_SECURE ||
      env.SMTP_REQUIRE_TLS
    ) {
      return invalid(
        'Local mail capture requires Mailpit or loopback on port 1025 without TLS or credentials',
      );
    }
  } else if (
    !env.SMTP_USER ||
    !env.SMTP_PASSWORD ||
    env.SMTP_SECURE === env.SMTP_REQUIRE_TLS ||
    (env.SMTP_PORT === 465 && !env.SMTP_SECURE) ||
    (env.SMTP_PORT === 587 && env.SMTP_SECURE)
  ) {
    return invalid(
      'SMTP requires credentials and either implicit TLS or required STARTTLS with a compatible port',
    );
  }
  return env;
});
