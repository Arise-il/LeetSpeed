import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import request from 'supertest';
import { AuthController } from '../src/auth/auth.controller.js';
import { AuthGuard } from '../src/auth/auth.guard.js';
import { AuthService } from '../src/auth/auth.service.js';
import { GoogleStrategy } from '../src/auth/oauth.strategy.js';
import { AppException } from '../src/common/app.exception.js';
import { configureApp } from '../src/configure-app.js';

const site = process.env.FRONTEND_URL;
const auth = {
    validateOAuthLogin: vi.fn().mockResolvedValue({ id: 1 }),
    createSession: vi.fn().mockResolvedValue({ refreshToken: 'mock-session' }),
    refresh: vi.fn().mockResolvedValue({
        refreshToken: 'rotated',
        accessToken: 'mock-access',
    }),
    signin: vi
        .fn()
        .mockResolvedValue({ refreshToken: 'session', accessToken: 'access' }),
    logout: vi.fn(),
};
const exchange = vi.fn((_code, _params, done) =>
    done(null, 'mock-provider-token'),
);
let app: INestApplication;
let client: ReturnType<typeof request>;

beforeAll(async () => {
    const config = new ConfigService({ TRUST_NGINX: true });
    const strategy = new GoogleStrategy(auth as unknown as AuthService, config);
    // Keep Passport redirects and verification intact, replacing both network calls.
    Object.assign(Reflect.get(strategy, '_oauth2'), {
        getOAuthAccessToken: exchange,
    });
    vi.spyOn(strategy, 'userProfile').mockImplementation((_token, done) =>
        done(null, { id: 'disposable' } as Parameters<typeof done>[1]),
    );
    // Vitest does not emit constructor parameter metadata.
    Reflect.defineMetadata('design:paramtypes', [AuthService], AuthController);
    const module = await Test.createTestingModule({
        controllers: [AuthController],
        providers: [
            { provide: AuthService, useValue: auth },
            { provide: ConfigService, useValue: config },
        ],
    })
        .overrideGuard(AuthGuard)
        .useValue({
            canActivate(context: ExecutionContext) {
                context.switchToHttp().getRequest().user = { id: 1 };
                return true;
            },
        })
        .overrideGuard(ThrottlerGuard)
        .useValue({ canActivate: () => true })
        .compile();
    app = module.createNestApplication();
    configureApp(app);
    app.getHttpAdapter()
        .getInstance()
        .get('/probe', (req: Request, res: Response) =>
            res.json({ ip: req.ip, secure: req.secure }),
        );
    await app.listen(0, '127.0.0.1');
    client = request(app.getHttpServer());
});

afterAll(async () => {
    await app?.close();
});
beforeEach(() => {
    vi.clearAllMocks();
});

const google = '/api/auth/google';
const callback = google + '/callback';
async function begin() {
    const start = await client.get(google).expect(302);
    const query = new URL(start.headers.location).searchParams;
    expect(query.get('redirect_uri')).toBe(process.env.GOOGLE_CALLBACK_URL);
    const cookie = start.headers['set-cookie'][0].split(';')[0];
    const state = query.get('state');
    expect(state).toBeTruthy();
    expect(cookie).not.toContain(state);
    return { state, cookie };
}

it('exchanges a bound code once and redirects without tokens', async () => {
    const { state, cookie } = await begin();
    const finish = () =>
        client
            .get(callback)
            .set('Cookie', cookie)
            .query({ code: 'mock', state });
    const result = await finish()
        .expect(303)
        .expect('Location', site + '/auth/google/callback');
    expect(result.headers['set-cookie']).toContainEqual(
        expect.stringContaining('refresh_token=mock-session'),
    );
    expect(auth.createSession).toHaveBeenCalledWith({ id: 1 });
    await finish()
        .expect(303)
        .expect('Location', site + '/login?oauthError=GOOGLE_AUTH_FAILED');
    expect(exchange).toHaveBeenCalledTimes(1);
});

it('blocks a code on the start URL, missing cookies and mismatched state', async () => {
    const { state, cookie } = await begin();
    for (const attempt of [
        client.get(google).query({ code: 'mock' }),
        client.get(callback).query({ code: 'mock', state }),
        client
            .get(callback)
            .set('Cookie', cookie)
            .query({ code: 'mock', state: 'wrong' }),
    ]) {
        await attempt
            .expect(303)
            .expect('Location', site + '/login?oauthError=GOOGLE_AUTH_FAILED');
    }
    expect(exchange).not.toHaveBeenCalled();
});

it('handles consent cancellation without a provider call', async () => {
    const { state, cookie } = await begin();
    await client
        .get(callback)
        .set('Cookie', cookie)
        .query({ state, error: 'access_denied' })
        .expect(303)
        .expect('Location', site + '/login?oauthError=GOOGLE_AUTH_CANCELLED');
    expect(exchange).not.toHaveBeenCalled();
});

it.each(['ACCOUNT_RESTRICTED', 'ACCOUNT_ALREADY_EXISTS', 'GOOGLE_AUTH_FAILED'])(
    'returns only the public error %s',
    async (code) => {
        const { state, cookie } = await begin();
        auth.validateOAuthLogin.mockRejectedValueOnce(
            code === 'GOOGLE_AUTH_FAILED'
                ? new Error('private details')
                : new AppException(403, code, 'private details'),
        );
        await client
            .get(callback)
            .set('Cookie', cookie)
            .query({ code: 'mock', state })
            .expect(303)
            .expect('Location', site + '/login?oauthError=' + code);
        expect(auth.createSession).not.toHaveBeenCalled();
    },
);

it('uses only the nearest forwarded address behind Nginx', async () => {
    await client
        .get('/probe')
        .set('X-Forwarded-For', '192.0.2.1, 192.0.2.2')
        .set('X-Forwarded-Proto', 'https')
        .expect(200, { ip: '192.0.2.2', secure: true });
});

it.each(['signin', 'logout', 'refresh'])(
    'rejects untrusted %s requests',
    async (route) => {
        await client
            .post('/api/auth/' + route)
            .set('Origin', 'https://other.example.test')
            .expect(403);
        await client
            .post('/api/auth/' + route)
            .set('Sec-Fetch-Site', 'cross-site')
            .expect(403);
    },
);

it('allows refresh from the configured browser and a non-browser client', async () => {
    await client
        .post('/api/auth/refresh')
        .set('Origin', site!)
        .set('Cookie', 'refresh_token=mock')
        .expect(200)
        .expect('Access-Control-Allow-Origin', site!);
    expect(auth.refresh).toHaveBeenCalledWith('mock');
    await client.post('/api/auth/refresh').expect(200);
});

it('redirects safely when the provider rejects the code', async () => {
    const { state, cookie } = await begin();
    exchange.mockImplementationOnce((_code, _params, done) =>
        done(new Error('private provider error')),
    );
    await client
        .get(callback)
        .set('Cookie', cookie)
        .query({ code: 'mock', state })
        .expect(303)
        .expect('Location', site + '/login?oauthError=GOOGLE_AUTH_FAILED');
    expect(auth.createSession).not.toHaveBeenCalled();
});

it('keeps the refresh token out of JSON and clears the same cookie on logout', async () => {
    const login = await client
        .post('/api/auth/signin')
        .set('Origin', site!)
        .send({ email: 'user@example.com', password: 'disposable' })
        .expect(200);
    expect(login.body.accessToken).toBe('access');
    expect(login.body).not.toHaveProperty('refreshToken');
    expect(login.headers['set-cookie'][0]).toMatch(
        /^refresh_token=session;.*Path=\/api\/auth;.*HttpOnly; SameSite=Lax/,
    );
    const logout = await client
        .post('/api/auth/logout')
        .set('Origin', site!)
        .set('Cookie', 'refresh_token=session')
        .expect(200);
    expect(auth.logout).toHaveBeenCalledWith('session', 1);
    expect(logout.headers['set-cookie']).toContainEqual(
        expect.stringMatching(
            /^refresh_token=; Path=\/api\/auth; Expires=.*1970/,
        ),
    );
});
