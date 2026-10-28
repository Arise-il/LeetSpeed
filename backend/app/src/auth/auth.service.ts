
import {
    Injectable,
    ConflictException,
    UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { SigninDto } from './dto/signin.dto.js';
import { SignupDto } from './dto/signup.dto.js';
import * as argon2 from 'argon2';

@Injectable()
export class AuthService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService,
    ) {}

    async signup(dto: SignupDto) {
        const passwordHash = await argon2.hash(dto.password);

        try {
            const user = await this.prisma.user.create({
                data: {
                    email: dto.email.trim().toLowerCase(),
                    passwordHash,
                },
                select: {
                    id: true,
                    email: true,
                    createdAt: true,
                },
            });

            return user;
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                throw new ConflictException('Email already registered');
            }

            throw error;
        }
    }

    async signin(dto: SigninDto) {
        const user = await this.prisma.user.findUnique({
            where: {
                email: dto.email.trim().toLowerCase(),
            },
        });

        if (!user) {
            throw new UnauthorizedException('Invalid email or password');
        }

        const isPasswordValid = await argon2.verify(
            user.passwordHash,
            dto.password,
        );

        if (!isPasswordValid) {
            throw new UnauthorizedException('Invalid email or password');
        }

        const accessToken = await this.jwtService.signAsync(
            {
                sub: user.id,
                email: user.email,
                type: 'access',
            },
            {
                secret: process.env.JWT_ACCESS_SECRET!,
                expiresIn: '15s',
            },
        );

        const refreshToken = await this.jwtService.signAsync(
            {
                sub: user.id,
                type: 'refresh',
            },
            {
                secret: process.env.JWT_REFRESH_SECRET!,
                expiresIn: '1d',
            },
        );

        await this.saveRefreshToken(user.id, refreshToken);

        return {
            accessToken,
            tokenType: 'Bearer',
            refreshToken,
        };
    }

    async refresh(refreshToken: string) {
        if (!refreshToken || typeof refreshToken !== 'string') {
            throw new UnauthorizedException('Refresh token required');
        }

        let payload: {
            sub: number;
            type: string;
        };

        try {
            payload = await this.jwtService.verifyAsync(
                refreshToken,
                {
                    secret: process.env.JWT_REFRESH_SECRET!,
                    algorithms: ['HS256'],
                },
            );
        } catch {
            throw new UnauthorizedException(
                'Invalid or expired refresh token',
            );
        }

        if (
            payload.type !== 'refresh' ||
            !Number.isInteger(payload.sub)
        ) {
            throw new UnauthorizedException('Invalid refresh token');
        }

        const user = await this.prisma.user.findUnique({
            where: { id: payload.sub },
        });

        if (!user || !user.refreshTokenHash) {
            throw new UnauthorizedException('Refresh token not recognized');
        }

        const isRefreshTokenValid = await argon2.verify(
            user.refreshTokenHash,
            refreshToken,
        );

        if (!isRefreshTokenValid) {
            throw new UnauthorizedException('Refresh token revoked');
        }

        const accessToken = await this.jwtService.signAsync(
            {
                sub: user.id,
                email: user.email,
                type: 'access',
            },
            {
                secret: process.env.JWT_ACCESS_SECRET!,
                expiresIn: '15s',
            },
        );

        return {
            accessToken,
            tokenType: 'Bearer',
        };
    }

    private async saveRefreshToken(
        userId: number,
        refreshToken: string,
    ) {
        const refreshTokenHash = await argon2.hash(refreshToken);

        await this.prisma.user.update({
            where: { id: userId },
            data: { refreshTokenHash },
        });
    }
}
