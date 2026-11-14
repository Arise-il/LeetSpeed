import {
    Injectable,
    CanActivate,
    ExecutionContext,
    UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

export type AuthenticatedRequest = Request & {
    user: { id: number };
};

@Injectable()
export class AuthGuard implements CanActivate {
    constructor(
        private readonly jwtService: JwtService,
    ) {}

    async canActivate( context: ExecutionContext, ): Promise<boolean> {
        const request = context
            .switchToHttp()
            .getRequest<AuthenticatedRequest>();

        const authorization = request.headers.authorization;
        const token = authorization?.startsWith('Bearer ')
            ? authorization.slice('Bearer '.length)
            : undefined;

        if (!token || typeof token !== 'string') {
            throw new UnauthorizedException(
                'Access token required',
            );
        }

        try {
            const payload = await this.jwtService.verifyAsync(
                token,
                {
                    secret: process.env.JWT_ACCESS_SECRET!,
                    algorithms: ['HS256'],
                },
            );

            if (
                payload.type !== 'access' ||
                !Number.isSafeInteger(payload.sub) ||
                payload.sub <= 0
            ) {
                throw new UnauthorizedException(
                    'Invalid access token',
                );
            }

            request.user = { id: payload.sub };

            return true;
        } catch {
            throw new UnauthorizedException(
                'Invalid or expired access token',
            );
        }
    }
}
