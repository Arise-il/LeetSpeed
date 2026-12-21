import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import type { Profile } from 'passport-google-oauth20';
import { AuthService } from './auth.service.js';
import { GoogleOAuthGuard } from './google-oauth.guard.js';

describe('Google identity checks', () => {
    const profile = {
        id: 'disposable',
        emails: [{ verified: true, value: 'user@example.test' }],
    } as Profile;
    const findUnique = vi.fn();
    const service = Object.assign(Object.create(AuthService.prototype), {
        prisma: { user: { findUnique } },
    }) as AuthService;

    beforeEach(() => {
        findUnique.mockReset();
    });

    it('requires a verified provider address before looking up accounts', async () => {
        await expect(
            service.validateOAuthLogin({ ...profile, emails: [] }),
        ).rejects.toBeInstanceOf(UnauthorizedException);
        expect(findUnique).not.toHaveBeenCalled();
    });

    it('does not silently link an existing password account', async () => {
        findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 1 });
        await expect(service.validateOAuthLogin(profile)).rejects.toMatchObject(
            {
                response: { error: { code: 'ACCOUNT_ALREADY_EXISTS' } },
            },
        );
    });

    it('blocks suspended accounts', async () => {
        findUnique.mockResolvedValueOnce({ status: 'SUSPENDED' });
        await expect(service.validateOAuthLogin(profile)).rejects.toMatchObject(
            {
                response: { error: { code: 'ACCOUNT_RESTRICTED' } },
            },
        );
    });
});

it('expires the login attempt even if the browser retains the cookie', () => {
    const guard = new GoogleOAuthGuard();
    const res = { setHeader: vi.fn(), cookie: vi.fn(), clearCookie: vi.fn() };
    const req = { path: '/api/auth/google', query: {}, cookies: {} };
    const context = {
        switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
    } as ExecutionContext;
    const start = guard.getAuthenticateOptions(context);
    req.path += '/callback';
    req.cookies = { google_login: res.cookie.mock.calls[0][1] };
    req.query = { state: start?.state, code: 'mock' };
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 300_000);
    try {
        expect(() => guard.getAuthenticateOptions(context)).toThrow();
    } finally {
        clock.mockRestore();
    }
});
