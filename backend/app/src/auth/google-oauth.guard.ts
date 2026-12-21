import { randomBytes } from 'node:crypto';
import {
    ExecutionContext,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import type { Request, Response } from 'express';
import { AppException } from '../common/app.exception.js';

const lifetime = 5 * 60_000;
const cookie = 'google_login';

@Injectable()
export class GoogleOAuthGuard extends AuthGuard('google') {
    // One API instance. A restart invalidates unfinished logins, never sessions.
    private readonly pending = new Map<
        string,
        { state: string; expires: number }
    >();

    override getAuthenticateOptions(context: ExecutionContext) {
        const http = context.switchToHttp();
        const req = http.getRequest<Request>();
        const res = http.getResponse<Response>();
        const options = {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax' as const,
            path: '/api/auth/google',
        };
        res.setHeader('Cache-Control', 'no-store');
        const id = req.cookies?.[cookie];
        const attempt = this.pending.get(id);
        this.pending.delete(id);

        if (/\/google\/?$/i.test(req.path)) {
            // Passport also accepts codes on the initiation URL. Only the callback
            // may exchange a code, after checking its browser binding.
            if (req.query.code || req.query.error || req.body?.code) {
                throw new UnauthorizedException();
            }
            const now = Date.now();
            for (const [key, value] of this.pending) {
                if (value.expires > now) break;
                this.pending.delete(key);
            }
            if (this.pending.size >= 4096) {
                throw new AppException(
                    429,
                    'TOO_MANY_ATTEMPTS',
                    'Try again later.',
                );
            }
            const nonce = randomBytes(32).toString('base64url');
            const state = randomBytes(32).toString('base64url');
            this.pending.set(nonce, { state, expires: now + lifetime });
            res.cookie(cookie, nonce, { ...options, maxAge: lifetime });
            return { state };
        }

        res.clearCookie(cookie, options);
        if (
            !attempt ||
            attempt.expires <= Date.now() ||
            req.query.state !== attempt.state
        ) {
            throw new AppException(
                401,
                'INVALID_OAUTH_STATE',
                'Restart Google sign-in.',
            );
        }
        if (
            req.query.error ||
            typeof req.query.code !== 'string' ||
            !req.query.code
        ) {
            throw new UnauthorizedException();
        }
        return undefined;
    }
}
