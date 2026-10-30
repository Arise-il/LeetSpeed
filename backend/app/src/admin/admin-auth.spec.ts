import 'reflect-metadata';
import { createHash } from 'node:crypto';
import { ValidationPipe } from '@nestjs/common';
import type { INestApplication, ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import type { JwtSignOptions } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import * as argon2 from 'argon2';
import request from 'supertest';
import { AdminModule } from './admin.module.js';
import { AdminAuthorizationGuard } from './admin-authorization.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  ADMIN_ACCESS_AUDIENCE,
  ADMIN_REFRESH_AUDIENCE,
  ADMIN_JWT_ISSUER,
} from './admin-auth.constants.js';

const secret = 'admin-test-only-signing-secret-at-least-32-bytes';
const jwt = new JwtService();
const digest = (token: string) =>
  createHash('sha256').update(token).digest('hex');

type AdminRecord = {
  id: number;
  email: string;
  passwordHash: string;
  refreshTokenHash: string | null;
};

describe('Admin authentication and authorization (HTTP)', () => {
  let app: INestApplication;
  let admin: AdminRecord | null;
  let passwordHash: string;
  const deletedIds: number[] = [];

  const prisma = {
    admin: {
      findUnique: vi.fn(
        async ({ where }: { where: { id?: number; email?: string } }) => {
          if (!admin) return null;
          if (where.id !== undefined && where.id !== admin.id) return null;
          if (where.email !== undefined && where.email !== admin.email)
            return null;
          return { ...admin };
        },
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: number; refreshTokenHash?: string };
          data: { refreshTokenHash: string };
        }) => {
          // Model the atomic compare-and-replace performed by SQL UPDATE.
          if (
            !admin ||
            admin.id !== where.id ||
            (where.refreshTokenHash !== undefined &&
              admin.refreshTokenHash !== where.refreshTokenHash)
          ) {
            return { count: 0 };
          }
          admin.refreshTokenHash = data.refreshTokenHash;
          return { count: 1 };
        },
      ),
    },
    user: {
      delete: vi.fn(async ({ where }: { where: { id: number } }) => {
        if (where.id === 999) {
          throw new Prisma.PrismaClientKnownRequestError('Missing user', {
            code: 'P2025',
            clientVersion: '7.10.1',
          });
        }
        deletedIds.push(where.id);
        return { id: where.id, email: 'user@example.com' };
      }),
    },
  };

  function sign(
    payload: Record<string, unknown> = {},
    options: JwtSignOptions = {},
  ): string {
    return jwt.sign(
      { sub: 1, type: 'admin', ...payload },
      {
        secret,
        algorithm: 'HS256',
        issuer: ADMIN_JWT_ISSUER,
        audience: ADMIN_ACCESS_AUDIENCE,
        jwtid: 'test-token-id',
        expiresIn: 600,
        ...options,
      },
    );
  }

  const login = () =>
    request(app.getHttpServer())
      .post('/admin/signin')
      .send({ email: 'admin@example.com', password: 'valid-password' });

  const refresh = (refreshToken: string) =>
    request(app.getHttpServer()).post('/admin/refresh').send({ refreshToken });

  beforeAll(async () => {
    vi.stubEnv('JWT_ADMIN_SECRET', secret);
    passwordHash = await argon2.hash('valid-password');
    const module = await Test.createTestingModule({ imports: [AdminModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  beforeEach(() => {
    admin = {
      id: 1,
      email: 'admin@example.com',
      passwordHash,
      refreshTokenHash: null,
    };
    deletedIds.length = 0;
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  it('signs in publicly with 10-minute access and 8-hour refresh JWTs and stores only a hash', async () => {
    const response = await login().expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: 600,
      refreshExpiresIn: 28800,
    });
    for (const [field, audience, type, ttl] of [
      ['accessToken', ADMIN_ACCESS_AUDIENCE, 'admin', 600],
      ['refreshToken', ADMIN_REFRESH_AUDIENCE, 'admin-refresh', 28800],
    ] as const) {
      const payload = jwt.verify(response.body[field], {
        secret,
        audience,
        issuer: ADMIN_JWT_ISSUER,
        algorithms: ['HS256'],
      });
      expect(payload).toMatchObject({ sub: 1, type });
      expect(payload.exp - payload.iat).toBe(ttl);
      expect(payload.jti).toBeTruthy();
    }
    expect(admin?.refreshTokenHash).toBe(digest(response.body.refreshToken));
    expect(admin?.refreshTokenHash).not.toBe(response.body.refreshToken);
  });

  it.each([
    { email: 'missing@example.com', password: 'valid-password' },
    { email: 'admin@example.com', password: 'wrong-password' },
  ])(
    'rejects invalid credentials without issuing refresh credentials',
    async (credentials) => {
      const response = await request(app.getHttpServer())
        .post('/admin/signin')
        .send(credentials)
        .expect(401);
      expect(response.body.message).toBe('Invalid email or password');
      expect(prisma.admin.updateMany).not.toHaveBeenCalled();
    },
  );

  it('rejects deletion without credentials', async () => {
    await request(app.getHttpServer())
      .delete('/admin/deleteuser/5')
      .expect(401);
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it.each([
    [
      'normal user, even with an overlapping ID and admin role claim',
      () => sign({ type: 'access', role: 'ADMIN' }),
    ],
    [
      'normal user signing key',
      () => sign({ type: 'access' }, { secret: 'user-key' }),
    ],
    [
      'refresh token',
      () =>
        sign({ type: 'admin-refresh' }, { audience: ADMIN_REFRESH_AUDIENCE }),
    ],
    [
      'wrong token type with access audience',
      () => sign({ type: 'admin-refresh' }),
    ],
    ['expired access token', () => sign({}, { expiresIn: -1 })],
    ['wrong signature', () => sign({}, { secret: 'wrong-secret' })],
    ['wrong issuer', () => sign({}, { issuer: 'other-app' })],
    ['wrong audience', () => sign({}, { audience: 'user-api' })],
    ['wrong algorithm', () => sign({}, { algorithm: 'HS384' })],
    [
      'missing expiry',
      () =>
        jwt.sign(
          { sub: 1, type: 'admin' },
          {
            secret,
            algorithm: 'HS256',
            issuer: ADMIN_JWT_ISSUER,
            audience: ADMIN_ACCESS_AUDIENCE,
            jwtid: 'no-expiry-token',
          },
        ),
    ],
    ['invalid subject', () => sign({ sub: -1 })],
    ['string subject', () => sign({ sub: '1' })],
  ] as const)('rejects deletion with %s', async (_label, token) => {
    await request(app.getHttpServer())
      .delete('/admin/deleteuser/5')
      .set('Authorization', `Bearer ${token()}`)
      .expect(401);
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it('allows a current administrator to delete a user', async () => {
    const { body } = await login().expect(200);
    const response = await request(app.getHttpServer())
      .delete('/admin/deleteuser/5')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(200);
    expect(response.body.user.id).toBe(5);
    expect(deletedIds).toEqual([5]);
  });

  it('returns 404 when an authorized administrator deletes a missing user', async () => {
    await request(app.getHttpServer())
      .delete('/admin/deleteuser/999')
      .set('Authorization', `Bearer ${sign()}`)
      .expect(404);
  });

  it('denies a deleted administrator even when their signed token is unexpired', async () => {
    const { body } = await login().expect(200);
    admin = null;
    await request(app.getHttpServer())
      .delete('/admin/deleteuser/5')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(403);
    await refresh(body.refreshToken).expect(401);
    expect(prisma.user.delete).not.toHaveBeenCalled();
  });

  it('rotates refresh tokens and refuses reuse of the previous token', async () => {
    const first = await login().expect(200);
    const second = await refresh(first.body.refreshToken).expect(200);
    expect(second.body.refreshToken).not.toBe(first.body.refreshToken);
    expect(second.body).toMatchObject({
      expiresIn: 600,
      refreshExpiresIn: 28800,
    });
    expect(admin?.refreshTokenHash).toBe(digest(second.body.refreshToken));
    await refresh(first.body.refreshToken).expect(401);
    await refresh(second.body.refreshToken).expect(200);
  });

  it('accepts refresh without a valid access token', async () => {
    const { body } = await login().expect(200);
    await request(app.getHttpServer())
      .post('/admin/refresh')
      .set('Authorization', `Bearer ${sign({}, { expiresIn: -1 })}`)
      .send({ refreshToken: body.refreshToken })
      .expect(200);
  });

  it('allows only one of two simultaneous refresh requests to succeed', async () => {
    const { body } = await login().expect(200);
    const responses = await Promise.all([
      refresh(body.refreshToken),
      refresh(body.refreshToken),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 401,
    ]);
    const winner = responses.find((response) => response.status === 200)!;
    expect(admin?.refreshTokenHash).toBe(digest(winner.body.refreshToken));
  });

  it('replaces the old refresh credential on a subsequent signin', async () => {
    const first = await login().expect(200);
    const second = await login().expect(200);
    expect(second.body.refreshToken).not.toBe(first.body.refreshToken);
    await refresh(first.body.refreshToken).expect(401);
    await refresh(second.body.refreshToken).expect(200);
  });

  it.each([
    ['access token', (): string => sign()],
    [
      'wrong type with refresh audience',
      () => sign({ type: 'refresh' }, { audience: ADMIN_REFRESH_AUDIENCE }),
    ],
    [
      'expired refresh token',
      () =>
        sign(
          { type: 'admin-refresh' },
          { audience: ADMIN_REFRESH_AUDIENCE, expiresIn: -1 },
        ),
    ],
    [
      'invalid subject',
      () =>
        sign(
          { type: 'admin-refresh', sub: 0 },
          { audience: ADMIN_REFRESH_AUDIENCE },
        ),
    ],
    [
      'wrong signature',
      () =>
        sign(
          { type: 'admin-refresh' },
          { audience: ADMIN_REFRESH_AUDIENCE, secret: 'wrong' },
        ),
    ],
    ['malformed JWT', (): string => 'not-a-jwt'],
  ] as const)(
    'rejects refresh with %s even if the stored hash matches',
    async (_label, makeToken) => {
      const token = makeToken();
      admin!.refreshTokenHash = digest(token);
      await refresh(token).expect(401);
      expect(prisma.admin.updateMany).not.toHaveBeenCalled();
    },
  );

  it.each([
    {},
    { refreshToken: 123 },
    { refreshToken: '' },
    { refreshToken: 'x'.repeat(4097) },
    { refreshToken: 'token', role: 'ADMIN' },
  ])('validates refresh request bodies', async (body) => {
    await request(app.getHttpServer())
      .post('/admin/refresh')
      .send(body)
      .expect(400);
  });

  it('rejects a normal-user principal in the separate authorization guard', async () => {
    const guard = new AdminAuthorizationGuard(
      new Reflector(),
      prisma as unknown as PrismaService,
    );
    const context = {
      getHandler: () => () => undefined,
      switchToHttp: () => ({
        getRequest: () => ({ user: { adminId: 1, role: 'USER' } }),
      }),
    } as unknown as ExecutionContext;
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 403,
    });
    expect(prisma.admin.findUnique).not.toHaveBeenCalled();
  });
});
