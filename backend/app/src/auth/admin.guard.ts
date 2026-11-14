import {
    Injectable,
    CanActivate,
    ExecutionContext,
    HttpStatus,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserRole, AccountStatus } from '../generated/prisma/client.js';
import { AppException } from '../common/app.exception.js';

@Injectable()
export class AdminGuard implements CanActivate {
    constructor(
        private readonly jwtService: JwtService,
        private readonly prismaService: PrismaService,
    ) {}

    async canActivate(
        context: ExecutionContext,
    ): Promise<boolean> {
        const request = context
            .switchToHttp()
            .getRequest<Request>();

        const token = request.cookies?.access_token;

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

        const user = await this.prismaService.user.findUnique({
            where: { id: payload.sub },
        });

        if (!user) {
            throw new AppException(
                HttpStatus.UNAUTHORIZED,
                'USER_NOT_FOUND',
                'User no longer exists',
            );
        }

        if (user.status !== AccountStatus.ACTIVE) {
            throw new AppException(
                HttpStatus.FORBIDDEN,
                'ACCOUNT_INACTIVE',
                'Account is suspended or banned',
            );
        }

        if (user.role !== UserRole.ADMIN) {
            throw new AppException(
                HttpStatus.FORBIDDEN,
                'INSUFFICIENT_PERMISSIONS',
                'Admin privileges required',
            );
        }

        return true;
    }
}