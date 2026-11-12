import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { Prisma, type User } from '../src/generated/prisma/client.js';

describe('Simple cookie authentication (in-memory Prisma)', () => {
    let app: INestApplication;
    let user: User;
    let passwordHash: string;
    let jwtService: JwtService;
    let accessSecret: string;
    let refreshSecret: string;
    const password = 'correct-password';

    const matches = (where: Partial<User>) => {
        return Object.entries(where).every(([key, value]) => {
            return user[key as keyof User] === value;
        });
    };

    const updateMany = async ({
        where,
        data,
    }: {
        where: Partial<User>;
        data: Partial<User>;
    }) => {
        if (!matches(where)) {
            return { count: 0 };
        }
        Object.assign(user, data);
        return { count: 1 };
    };

    const prisma = {
        user: {
            create: vi.fn(async ({ data }) => {
                if (
                    data.email === user.email ||
                    data.username === user.username
                ) {
                    throw new Prisma.PrismaClientKnownRequestError(
                        'Unique constraint failed',
                        { code: 'P2002', clientVersion: 'test' },
                    );
                }
                user = { ...user, ...data, id: 2, refreshTokenHash: null };
                return { id: user.id };
            }),
            findUnique: vi.fn(async ({ where }) => {
                // Prisma returns a snapshot, not a live mutable database row.
                return matches(where) ? { ...user } : null;
            }),
            update: vi.fn(async ({ data }) => {
                Object.assign(user, data);
                return { ...user };
            }),
            updateMany: vi.fn(updateMany),
        },
    };

    const cookies = (response: request.Response): string[] => {
        return response.headers['set-cookie'] as unknown as string[];
    };
    const cookie = (response: request.Response, name: string) => {
        const value = cookies(response).find((item) => {
            return item.startsWith(`${name}=`);
        });
        return value!.split(';')[0];
    };
    const signin = () => {
        return request(app.getHttpServer())
            .post('/auth/signin')
            .send({ email: user.email, password });
    };
    const refresh = (value: string) => {
        return request(app.getHttpServer())
            .post('/auth/refresh')
            .set('Cookie', value);
    };

    beforeAll(async () => {
        passwordHash = await argon2.hash(password);
        const module = await Test.createTestingModule({
            imports: [AppModule],
        })
            .overrideProvider(PrismaService)
            .useValue(prisma)
            .compile();
        app = module.createNestApplication();
        configureApp(app);
        await app.init();
        jwtService = module.get(JwtService);
        const config = module.get(ConfigService);
        accessSecret = config.getOrThrow('JWT_ACCESS_SECRET');
        refreshSecret = config.getOrThrow('JWT_REFRESH_SECRET');
    });

    beforeEach(() => {
        vi.clearAllMocks();
        user = {
            id: 1,
            username: 'racer',
            email: 'racer@example.test',
            passwordHash,
            fortyTwoId: null,
            avatarUrl: null,
            role: 'PLAYER',
            eloRating: 1000,
            status: 'ACTIVE',
            suspendedUntil: null,
            refreshTokenHash: null,
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
        };
    });

    afterAll(async () => {
        await app.close();
    });

    it('creates an account with a hashed password and allows sign-in', async () => {
        const response = await request(app.getHttpServer())
            .post('/auth/signup')
            .send({
                username: '  new-racer  ',
                email: '  NEW@EXAMPLE.TEST  ',
                password,
            })
            .expect(201);
        expect(response.body).toEqual({
            message: 'Account created successfully. Please sign in.',
        });
        expect(response.headers['set-cookie']).toBeUndefined();
        expect(prisma.user.create).toHaveBeenCalledWith({
            data: {
                username: 'new-racer',
                email: 'new@example.test',
                passwordHash: expect.stringMatching(/^\$argon2id\$/),
            },
            select: { id: true },
        });
        expect(await argon2.verify(user.passwordHash!, password)).toBe(true);
        expect(user.role).toBe('PLAYER');
        expect(user.refreshTokenHash).toBeNull();
        await signin().expect(200);
    });

    it.each([
        { username: 'different-racer', email: ' RACER@EXAMPLE.TEST ' },
        { username: 'racer', email: 'different@example.test' },
    ])('returns 409 for duplicate email or username', async (account) => {
        const response = await request(app.getHttpServer())
            .post('/auth/signup')
            .send({ ...account, password })
            .expect(409);
        expect(response.body.error.code).toBe('CONFLICT');
        expect(user.email).toBe('racer@example.test');
    });

    it('validates signup fields and rejects privilege and identity fields', async () => {
        const valid = {
            username: 'new-racer',
            email: 'new@example.test',
            password,
        };
        for (const body of [
            {},
            { ...valid, username: '   ' },
            { ...valid, username: 'a'.repeat(31) },
            { ...valid, email: 'invalid' },
            { ...valid, password: 'short' },
            { ...valid, password: 12345678 },
            { ...valid, role: 'ADMIN' },
            { ...valid, userId: 1 },
            { ...valid, refreshTokenHash: 'injected' },
        ]) {
            const response = await request(app.getHttpServer())
                .post('/auth/signup')
                .send(body)
                .expect(400);
            expect(response.body.error.code).toBe('VALIDATION_ERROR');
        }
        expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('does not report signup success when the database write fails', async () => {
        prisma.user.create.mockRejectedValueOnce(new Error('database offline'));
        const response = await request(app.getHttpServer())
            .post('/auth/signup')
            .send({
                username: 'new-racer',
                email: 'new@example.test',
                password,
            })
            .expect(500);
        expect(response.body.error.code).toBe('INTERNAL_SERVER_ERROR');
        expect(response.headers['set-cookie']).toBeUndefined();
    });

    it('sets the requested cookies and stores an Argon2 refresh hash', async () => {
        const response = await signin().expect(200);
        expect(response.body).toEqual({ message: 'Signed in successfully' });
        expect(response.headers['cache-control']).toBe('no-store');
        expect(cookies(response)).toEqual([
            expect.stringMatching(
                /^access_token=.+; Max-Age=600; Path=\/; .*HttpOnly; SameSite=Lax$/,
            ),
            expect.stringMatching(
                /^refresh_token=.+; Max-Age=86400; Path=\/auth; .*HttpOnly; SameSite=Lax$/,
            ),
        ]);
        expect(user.refreshTokenHash).toMatch(/^\$argon2id\$/);
        const rawRefresh = cookie(response, 'refresh_token').split('=')[1];
        expect(await argon2.verify(user.refreshTokenHash!, rawRefresh)).toBe(
            true,
        );
        const accessToken = cookie(response, 'access_token').split('=')[1];
        const access = await jwtService.verifyAsync(accessToken, {
            secret: accessSecret,
            algorithms: ['HS256'],
        });
        const refreshPayload = await jwtService.verifyAsync(rawRefresh, {
            secret: refreshSecret,
            algorithms: ['HS256'],
        });
        expect(access).toMatchObject({
            sub: 1,
            email: user.email,
            type: 'access',
        });
        expect(access.exp - access.iat).toBe(600);
        expect(refreshPayload).toMatchObject({ sub: 1, type: 'refresh' });
        expect(refreshPayload.email).toBeUndefined();
        expect(refreshPayload.exp - refreshPayload.iat).toBe(86400);
        expect(refreshPayload.jti).toBeTypeOf('string');
    });

    it('normalizes email before validation and database lookup', async () => {
        await request(app.getHttpServer())
            .post('/auth/signin')
            .send({
                email: '  RACER@EXAMPLE.TEST  ',
                password,
            })
            .expect(200);
        expect(prisma.user.findUnique).toHaveBeenCalledWith({
            where: { email: 'racer@example.test' },
        });
    });

    it('sets Secure in production and clears cookies with matching options', async () => {
        const previousEnvironment = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';
        try {
            const signed = await signin().expect(200);
            expect(
                cookies(signed).every((value) => value.includes('; Secure;')),
            ).toBe(true);
            const out = await request(app.getHttpServer())
                .post('/auth/logout')
                .set('Cookie', cookie(signed, 'refresh_token'))
                .expect(200);
            expect(cookies(out)).toEqual([
                expect.stringContaining(
                    'access_token=; Path=/; Expires=Thu, 01 Jan 1970',
                ),
                expect.stringContaining(
                    'refresh_token=; Path=/auth; Expires=Thu, 01 Jan 1970',
                ),
            ]);
            expect(
                cookies(out).every((value) => value.includes('; Secure;')),
            ).toBe(true);
            expect(
                cookies(out).every((value) =>
                    value.includes('HttpOnly; Secure; SameSite=Lax'),
                ),
            ).toBe(true);
        } finally {
            process.env.NODE_ENV = previousEnvironment;
        }
    });

    it('rotates refresh tokens and rejects replay without revoking the new session', async () => {
        const first = await signin().expect(200);
        const second = await refresh(cookie(first, 'refresh_token')).expect(
            200,
        );
        expect(second.body).toEqual({
            message: 'Session refreshed successfully',
        });
        expect(cookies(second)).toHaveLength(2);
        expect(cookie(second, 'refresh_token')).not.toBe(
            cookie(first, 'refresh_token'),
        );
        await refresh(cookie(first, 'refresh_token')).expect(401);
        await refresh(cookie(second, 'refresh_token')).expect(200);
    });

    it('allows one concurrent refresh and preserves the winning session', async () => {
        const signed = await signin().expect(200);
        const results = await Promise.all([
            refresh(cookie(signed, 'refresh_token')),
            refresh(cookie(signed, 'refresh_token')),
        ]);
        expect(results.map((result) => result.status).sort()).toEqual([
            200, 401,
        ]);
        const winner = results.find((result) => result.status === 200)!;
        await refresh(cookie(winner, 'refresh_token')).expect(200);
    });

    it('sends and clears cookies correctly using a cookie jar', async () => {
        const browser = request.agent(app.getHttpServer());
        await browser
            .post('/auth/signin')
            .send({ email: user.email, password })
            .expect(200);
        await browser.post('/auth/refresh').expect(200);
        const out = await browser.post('/auth/logout').expect(200);
        expect(out.body).toEqual({ message: 'Signed out successfully' });
        expect(user.refreshTokenHash).toBeNull();
        await browser.post('/auth/refresh').expect(401);
        await browser.post('/auth/logout').expect(200);
    });

    it('makes logout harmless for missing, malformed, or JSON cookies', async () => {
        const signed = await signin().expect(200);
        await request(app.getHttpServer()).post('/auth/logout').expect(200);
        for (const value of ['bad', 'j:{"sub":1}']) {
            await request(app.getHttpServer())
                .post('/auth/logout')
                .set('Cookie', `refresh_token=${value}`)
                .expect(200);
        }
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
        await refresh(cookie(signed, 'refresh_token')).expect(200);
    });

    it('does not let an old refresh cookie revoke a new login', async () => {
        const old = await signin().expect(200);
        const current = await signin().expect(200);
        await request(app.getHttpServer())
            .post('/auth/logout')
            .set('Cookie', cookie(old, 'refresh_token'))
            .expect(200);
        await refresh(cookie(current, 'refresh_token')).expect(200);
    });

    it('does not revoke a session that changes during logout verification', async () => {
        const signed = await signin().expect(200);
        const newHash = await argon2.hash('a-new-session');
        prisma.user.updateMany.mockImplementationOnce(async (args) => {
            user.refreshTokenHash = newHash;
            return updateMany(args);
        });
        await request(app.getHttpServer())
            .post('/auth/logout')
            .set('Cookie', cookie(signed, 'refresh_token'))
            .expect(200);
        expect(user.refreshTokenHash).toBe(newHash);
    });

    it.each([
        { email: 'unknown@example.test', password },
        { email: 'racer@example.test', password: 'wrong-password' },
    ])(
        'rejects invalid credentials without exposing account details',
        async (body) => {
            const response = await request(app.getHttpServer())
                .post('/auth/signin')
                .send(body)
                .expect(401);
            expect(response.body).toEqual({
                error: {
                    code: 'UNAUTHENTICATED',
                    message: 'Invalid email or password',
                },
            });
            expect(response.headers['set-cookie']).toBeUndefined();
        },
    );

    it('rejects an account without a password', async () => {
        user.passwordHash = null;
        await signin().expect(401);
    });

    it.each(['SUSPENDED', 'BANNED'] as const)(
        'preserves the existing %s account check',
        async (status) => {
            const signed = await signin().expect(200);
            user.status = status;
            await signin().expect(403);
            await refresh(cookie(signed, 'refresh_token')).expect(403);
        },
    );

    it('validates the sign-in DTO, including extra identity fields', async () => {
        for (const body of [
            {},
            { email: 'bad', password },
            { email: user.email, password: '' },
            { email: user.email, password, userId: 2 },
        ]) {
            const response = await request(app.getHttpServer())
                .post('/auth/signin')
                .send(body)
                .expect(400);
            expect(response.body.error.code).toBe('VALIDATION_ERROR');
        }
    });

    it('rejects missing, malformed, and tampered refresh cookies', async () => {
        await request(app.getHttpServer()).post('/auth/refresh').expect(401);
        await refresh('refresh_token=bad').expect(401);
        await refresh('refresh_token=j:{"sub":1}').expect(401);
        const signed = await signin().expect(200);
        await refresh(cookie(signed, 'refresh_token') + 'tampered').expect(401);
    });

    it.each([0, -1, 1.5, '1', null, Number.MAX_SAFE_INTEGER + 1])(
        'rejects invalid refresh subject %s',
        async (sub) => {
            const token = await jwtService.signAsync(
                { sub, type: 'refresh' },
                {
                    secret: refreshSecret,
                    algorithm: 'HS256',
                    expiresIn: '1d',
                },
            );
            await refresh(`refresh_token=${token}`).expect(401);
        },
    );

    it('rejects wrong token purpose, signing algorithm, secret, and expiry', async () => {
        const wrongPurpose = await jwtService.signAsync(
            { sub: 1, type: 'access' },
            {
                secret: refreshSecret,
                algorithm: 'HS256',
                expiresIn: '1d',
            },
        );
        const wrongAlgorithm = await jwtService.signAsync(
            { sub: 1, type: 'refresh' },
            {
                secret: refreshSecret,
                algorithm: 'HS384',
                expiresIn: '1d',
            },
        );
        const wrongSecret = await jwtService.signAsync(
            { sub: 1, type: 'refresh' },
            {
                secret: accessSecret,
                algorithm: 'HS256',
                expiresIn: '1d',
            },
        );
        const expired = await jwtService.signAsync(
            { sub: 1, type: 'refresh' },
            {
                secret: refreshSecret,
                algorithm: 'HS256',
                expiresIn: -1,
            },
        );
        for (const token of [
            wrongPurpose,
            wrongAlgorithm,
            wrongSecret,
            expired,
        ]) {
            await refresh(`refresh_token=${token}`).expect(401);
            await request(app.getHttpServer())
                .post('/auth/logout')
                .set('Cookie', `refresh_token=${token}`)
                .expect(200);
        }
    });

    it('returns database errors without falsely reporting successful logout', async () => {
        const signed = await signin().expect(200);
        prisma.user.updateMany.mockRejectedValueOnce(
            new Error('database offline'),
        );
        const out = await request(app.getHttpServer())
            .post('/auth/logout')
            .set('Cookie', cookie(signed, 'refresh_token'))
            .expect(500);
        expect(out.body.error.code).toBe('INTERNAL_SERVER_ERROR');
        expect(out.headers['set-cookie']).toBeUndefined();
        expect(user.refreshTokenHash).not.toBeNull();
    });

    it('keeps credentialed CORS and the existing route paths', async () => {
        const signed = await request(app.getHttpServer())
            .post('/auth/signin')
            .set('Origin', 'http://localhost:5173')
            .send({ email: user.email, password })
            .expect(200);
        expect(signed.headers['access-control-allow-credentials']).toBe('true');
        await request(app.getHttpServer()).get('/api/user').expect(404);
        await request(app.getHttpServer()).post('/api/auth/signin').expect(404);
    });
});
