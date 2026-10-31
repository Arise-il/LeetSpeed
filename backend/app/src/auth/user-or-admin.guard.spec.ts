import 'reflect-metadata';
import {
  Controller,
  Get,
  Req,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import request from 'supertest';
import { AppController } from '../app.controller.js';
import { AppService } from '../app.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthModule } from './auth.module.js';
import { UserOrAdminGuard } from './user-or-admin.guard.js';
import {
  ADMIN_ACCESS_AUDIENCE,
  ADMIN_JWT_ISSUER,
} from '../admin/admin-auth.constants.js';

// Test-only route to observe the principal produced by the real Passport guard.
@Controller('test-principal')
@UseGuards(UserOrAdminGuard)
class PrincipalController {
  @Get()
  getPrincipal(@Req() req: { user: unknown }) {
    return req.user;
  }
}

const userSecret = 'test-only-user-signing-secret-at-least-32-bytes';
const jwt = new JwtService();

describe.each([
  {
    label: 'different signing secrets',
    adminSecret: 'test-only-admin-signing-secret-at-least-32-bytes',
    refreshSecret: 'test-only-refresh-signing-secret-at-least-32-bytes',
  },
  {
    label: 'coinciding signing secrets',
    adminSecret: userSecret,
    refreshSecret: userSecret,
  },
])('UserOrAdminGuard with $label', ({ adminSecret, refreshSecret }) => {
  let app: INestApplication;
  let passwordHash: string;
  let user: {
    id: number;
    email: string;
    passwordHash: string;
    refreshTokenHash: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  let admin: {
    id: number;
    email: string;
    passwordHash: string;
    refreshTokenHash: string | null;
  };

  const prisma = {
    user: {
      findUnique: vi.fn(
        async ({ where }: { where: { id?: number; email?: string } }) => {
          return where.id === user.id || where.email === user.email
            ? { ...user }
            : null;
        },
      ),
      findMany: vi.fn(
        async ({ select }: { select: Record<string, boolean> }) => [
          Object.fromEntries(
            Object.entries(user).filter(([field]) => select[field]),
          ),
        ],
      ),
      update: vi.fn(
        async ({ data }: { data: { refreshTokenHash: string } }) => {
          user.refreshTokenHash = data.refreshTokenHash;
          return { ...user };
        },
      ),
      delete: vi.fn(async ({ where }: { where: { id: number } }) => ({
        id: where.id,
        email: user.email,
      })),
    },
    admin: {
      findUnique: vi.fn(
        async ({ where }: { where: { id?: number; email?: string } }) => {
          return where.id === admin.id || where.email === admin.email
            ? { ...admin }
            : null;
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
          if (
            where.id !== admin.id ||
            (where.refreshTokenHash !== undefined &&
              where.refreshTokenHash !== admin.refreshTokenHash)
          ) {
            return { count: 0 };
          }
          admin.refreshTokenHash = data.refreshTokenHash;
          return { count: 1 };
        },
      ),
    },
  };

  const login = (kind: 'user' | 'admin') =>
    request(app.getHttpServer())
      .post(kind === 'user' ? '/auth/signin' : '/admin/signin')
      .send({ email: `${kind}@example.com`, password: 'valid-password' });

  const getUsers = (token: string) =>
    request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${token}`);

  const signUser = (claims: Record<string, unknown> = {}) =>
    jwt.sign(
      { sub: 1, email: 'user@example.com', type: 'access', ...claims },
      { secret: userSecret, expiresIn: 600, algorithm: 'HS256' },
    );

  beforeAll(async () => {
    vi.stubEnv('JWT_ACCESS_SECRET', userSecret);
    vi.stubEnv('JWT_REFRESH_SECRET', refreshSecret);
    vi.stubEnv('JWT_ADMIN_SECRET', adminSecret);
    passwordHash = await argon2.hash('valid-password');
    // Importing AuthModule alone registers both strategies for the exported guard.
    const module = await Test.createTestingModule({
      imports: [AuthModule],
      controllers: [AppController, PrincipalController],
      providers: [AppService],
    })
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
    user = {
      id: 1,
      email: 'user@example.com',
      passwordHash,
      refreshTokenHash: null,
      createdAt: new Date('2026-10-30T00:00:00Z'),
      updatedAt: new Date('2026-10-30T00:00:00Z'),
    };
    // Deliberately overlap IDs: an ordinary user's ID must not confer admin rights.
    admin = {
      id: 1,
      email: 'admin@example.com',
      passwordHash,
      refreshTokenHash: null,
    };
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await app?.close();
    vi.unstubAllEnvs();
  });

  it.each(['user', 'admin'] as const)(
    'accepts a real %s signin access token and excludes stored secrets',
    async (kind) => {
      const { body } = await login(kind).expect(kind === 'user' ? 201 : 200);
      const response = await getUsers(body.accessToken).expect(200);
      expect(response.body).toEqual([
        {
          id: 1,
          email: 'user@example.com',
          createdAt: user.createdAt.toISOString(),
          updatedAt: user.updatedAt.toISOString(),
        },
      ]);
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        select: { id: true, email: true, createdAt: true, updatedAt: true },
      });
    },
  );

  it.each(['user', 'admin'] as const)(
    'rejects a real %s refresh token as an access credential',
    async (kind) => {
      const { body } = await login(kind).expect(kind === 'user' ? 201 : 200);
      await getUsers(body.refreshToken).expect(401);
      expect(prisma.user.findMany).not.toHaveBeenCalled();
    },
  );

  it('rejects missing credentials', async () => {
    await request(app.getHttpServer()).get('/users').expect(401);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it.each([
    ['malformed JWT', (): string => 'not-a-jwt'],
    [
      'wrong signature',
      (): string =>
        jwt.sign(
          { sub: 1, email: 'user@example.com', type: 'access' },
          { secret: 'wrong-key', expiresIn: 600 },
        ),
    ],
    [
      'expired user access',
      (): string =>
        jwt.sign(
          { sub: 1, email: 'user@example.com', type: 'access' },
          { secret: userSecret, expiresIn: -1 },
        ),
    ],
    [
      'expired admin access',
      (): string =>
        jwt.sign(
          { sub: 1, type: 'admin' },
          {
            secret: adminSecret,
            expiresIn: -1,
            issuer: ADMIN_JWT_ISSUER,
            audience: ADMIN_ACCESS_AUDIENCE,
            jwtid: 'expired-admin',
          },
        ),
    ],
    [
      'refresh type signed with user access key',
      (): string => signUser({ type: 'refresh' }),
    ],
    ['missing type', (): string => signUser({ type: undefined })],
    [
      'missing expiration',
      (): string =>
        jwt.sign(
          { sub: 1, email: 'user@example.com', type: 'access' },
          { secret: userSecret },
        ),
    ],
    ['invalid subject', (): string => signUser({ sub: -1 })],
    ['missing email', (): string => signUser({ email: undefined })],
    [
      'disallowed user algorithm',
      (): string =>
        jwt.sign(
          { sub: 1, email: 'user@example.com', type: 'access' },
          { secret: userSecret, expiresIn: 600, algorithm: 'HS384' },
        ),
    ],
    [
      'wrong admin audience',
      (): string =>
        jwt.sign(
          { sub: 1, type: 'admin' },
          {
            secret: adminSecret,
            expiresIn: 600,
            issuer: ADMIN_JWT_ISSUER,
            audience: 'wrong-audience',
            jwtid: 'wrong-aud',
          },
        ),
    ],
  ] as const)('rejects %s', async (_label, makeToken) => {
    await getUsers(makeToken()).expect(401);
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it('preserves distinct principals and ignores user-supplied admin role claims', async () => {
    const userResponse = await request(app.getHttpServer())
      .get('/test-principal')
      .set('Authorization', `Bearer ${signUser({ role: 'ADMIN', adminId: 1 })}`)
      .expect(200);
    expect(userResponse.body).toEqual({ userId: 1, email: 'user@example.com' });
    const { body } = await login('admin').expect(200);
    const adminResponse = await request(app.getHttpServer())
      .get('/test-principal')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(200);
    expect(adminResponse.body).toEqual({ adminId: 1, role: 'ADMIN' });
  });

  it('preserves user-only authentication and prevents normal users from deleting', async () => {
    const { body: userTokens } = await login('user').expect(201);
    await request(app.getHttpServer())
      .get('/auth/test')
      .set('Authorization', `Bearer ${userTokens.accessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .delete('/admin/deleteuser/1')
      .set('Authorization', `Bearer ${userTokens.accessToken}`)
      .expect(401);
    expect(prisma.user.delete).not.toHaveBeenCalled();
    const { body: adminTokens } = await login('admin').expect(200);
    await request(app.getHttpServer())
      .get('/auth/test')
      .set('Authorization', `Bearer ${adminTokens.accessToken}`)
      .expect(401);
    await request(app.getHttpServer())
      .delete('/admin/deleteuser/1')
      .set('Authorization', `Bearer ${adminTokens.accessToken}`)
      .expect(200);
  });

  it('preserves user refresh and accepts its replacement access token', async () => {
    const { body } = await login('user').expect(201);
    const refreshed = await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken: body.refreshToken })
      .expect(201);
    await getUsers(refreshed.body.accessToken).expect(200);
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken: body.refreshToken })
      .expect(201);
  });

  it('preserves admin refresh rotation and accepts its replacement access token', async () => {
    const { body } = await login('admin').expect(200);
    const refreshed = await request(app.getHttpServer())
      .post('/admin/refresh')
      .send({ refreshToken: body.refreshToken })
      .expect(200);
    await getUsers(refreshed.body.accessToken).expect(200);
    await request(app.getHttpServer())
      .post('/admin/refresh')
      .send({ refreshToken: body.refreshToken })
      .expect(401);
    await getUsers(refreshed.body.refreshToken).expect(401);
  });
});
