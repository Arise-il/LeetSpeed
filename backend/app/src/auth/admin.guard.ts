import {
    Injectable,
    CanActivate,
    ExecutionContext,
    HttpStatus,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AppException } from '../common/app.exception.js';
import { AuthenticatedRequest } from './types.js';

@Injectable()
export class AdminGuard implements CanActivate {
    constructor(
        private readonly jwtService: JwtService,
    ) {}

    async canActivate(
        context: ExecutionContext,
    ): Promise<boolean> {
        const request = context
            .switchToHttp()
            .getRequest<AuthenticatedRequest>();

        const authorization = request.headers.authorization;
        const token = authorization?.startsWith('Bearer ')
            ? authorization.slice('Bearer '.length)
            : undefined;

        if (!token || typeof token !== 'string') {
            throw new AppException(
                HttpStatus.UNAUTHORIZED,
                'TOKEN_MISSING',
                'Access token required',
            );
        }

        let payload;

        try {
            payload = await this.jwtService.verifyAsync(
                token,
                {
                    secret: process.env.JWT_ACCESS_SECRET!,
                    algorithms: ['HS256'],
                },
            );
        } catch {
            throw new AppException(
                HttpStatus.UNAUTHORIZED,
                'TOKEN_INVALID',
                'Invalid or expired access token',
            );
        }

        if (
            payload.type !== 'access' ||
            !Number.isSafeInteger(payload.sub) ||
            payload.sub <= 0
        ) {
            throw new AppException(
                HttpStatus.UNAUTHORIZED,
                'TOKEN_PAYLOAD_INVALID',
                'Invalid access token payload',
            );
        }

        if (payload.elor !== 'N') {
            throw new AppException(
                HttpStatus.FORBIDDEN,
                'INSUFFICIENT_PERMISSIONS',
                'Admin privileges required',
            );
        }

        request.user = {id: payload.sub, elor: payload.elor };
        return true;
    }
}