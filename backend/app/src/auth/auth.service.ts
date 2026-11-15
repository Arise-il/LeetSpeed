import {
    ForbiddenException,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import type { User } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SigninDto, SignupDto } from './dto/signin.dto.js';

@Injectable()
export class AuthService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService,
        private readonly config: ConfigService,
    ) {}

    async signup(dto: SignupDto) {
        const username = dto.username.trim();
        const email = dto.email.trim().toLowerCase();
        const passwordHash = await argon2.hash(dto.password);

        // Database uniqueness constraints also handle simultaneous signups.
        // The existing exception filter maps duplicates to 409 CONFLICT.
        await this.prisma.user.create({
            data: { username, email, passwordHash },
            select: { id: true },
        });
    }

    async getMe(userId: number) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: {
                id: true,
                username: true,
                email: true,
                avatarUrl: true,
                role: true,
                eloRating: true,
                status: true,
                createdAt: true,
            },
        });

        if (!user) {
            throw new UnauthorizedException('Invalid access token');
        }

        return user;
    }

    async signin(dto: SigninDto) {
        const email = dto.email.trim().toLowerCase();
        const user = await this.prisma.user.findUnique({
            where: { email },
        });

        if (!user || !user.passwordHash) {
            throw new UnauthorizedException('Invalid email or password');
        }

        const validPassword = await argon2.verify(
            user.passwordHash,
            dto.password,
        );

        if (!validPassword) {
            throw new UnauthorizedException('Invalid email or password');
        }

        if (user.status !== 'ACTIVE') {
            throw new ForbiddenException('This account is suspended or banned');
        }

        const tokens = await this.generateTokens(user);
        const refreshTokenHash = await argon2.hash(tokens.refreshToken);

        await this.prisma.user.update({
            where: { id: user.id },
            data: { refreshTokenHash },
        });

        return tokens;
    }

    async refresh(refreshToken: unknown) {
        if (typeof refreshToken !== 'string' || !refreshToken) {
            throw new UnauthorizedException('Refresh token is required');
        }

        const userId = await this.verifyRefreshToken(refreshToken);
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
        });

        if (!user || !user.refreshTokenHash) {
            throw new UnauthorizedException('Invalid refresh token');
        }

        const validToken = await argon2.verify(
            user.refreshTokenHash,
            refreshToken,
        );

        if (!validToken) {
            throw new UnauthorizedException('Invalid refresh token');
        }

        if (user.status !== 'ACTIVE') {
            throw new ForbiddenException('This account is suspended or banned');
        }

        const tokens = await this.generateTokens(user);
        const refreshTokenHash = await argon2.hash(tokens.refreshToken);

        // Only replace the session if it has not changed since we read it.
        const result = await this.prisma.user.updateMany({
            where: {
                id: user.id,
                refreshTokenHash: user.refreshTokenHash,
            },
            data: { refreshTokenHash },
        });

        if (result.count === 0) {
            throw new UnauthorizedException('The session has already changed');
        }

        return tokens;
    }

    async logout(refreshToken: unknown) {
        if (typeof refreshToken !== 'string' || !refreshToken) {
            return;
        }

        let userId: number;

        try {
            userId = await this.verifyRefreshToken(refreshToken);
        } catch (error) {
            if (error instanceof UnauthorizedException) {
                return;
            }
            throw error;
        }

        const user = await this.prisma.user.findUnique({
            where: { id: userId },
        });

        if (!user || !user.refreshTokenHash) {
            return;
        }

        const validToken = await argon2.verify(
            user.refreshTokenHash,
            refreshToken,
        );

        if (!validToken) {
            return;
        }

        // A stale logout must not revoke a newer login or refresh.
        await this.prisma.user.updateMany({
            where: {
                id: user.id,
                refreshTokenHash: user.refreshTokenHash,
            },
            data: { refreshTokenHash: null },
        });
    }

    private async generateTokens(user: User) {
        const accessToken = await this.jwtService.signAsync(
            { sub: user.id, email: user.email, type: 'access' },
            {
                secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
                algorithm: 'HS256',
                expiresIn: '10m',
            },
        );

        const refreshToken = await this.jwtService.signAsync(
            { sub: user.id, type: 'refresh' },
            {
                secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
                algorithm: 'HS256',
                expiresIn: '1d',
                // Prevent identical refresh tokens issued in the same second.
                jwtid: randomUUID(),
            },
        );

        return { accessToken, refreshToken };
    }

    private async verifyRefreshToken(refreshToken: string) {
        const secret = this.config.getOrThrow<string>('JWT_REFRESH_SECRET');
        let payload;

        try {
            payload = await this.jwtService.verifyAsync(refreshToken, {
                secret,
                algorithms: ['HS256'],
            });
        } catch {
            throw new UnauthorizedException('Invalid or expired refresh token');
        }

        const userId = payload.sub;

        if (
            payload.type !== 'refresh' ||
            typeof userId !== 'number' ||
            !Number.isSafeInteger(userId) ||
            userId <= 0
        ) {
            throw new UnauthorizedException('Invalid refresh token');
        }

        return userId;
    }
}
