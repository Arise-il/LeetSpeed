
import {
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminSigninDto } from './dto/admin-signin.dto.js';
import * as argon2 from 'argon2';

@Injectable()
export class AdminService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService,
    ) {}

    async signin(dto: AdminSigninDto) {
        // 1. Find the administrator
        const admin = await this.prisma.admin.findUnique({
            where: {
                email: dto.email.trim().toLowerCase(),
            },
        });

        if (!admin) {
            throw new UnauthorizedException(
                'Invalid email or password',
            );
        }

        // 2. Verify the password
        const isPasswordValid = await argon2.verify(
            admin.passwordHash,
            dto.password,
        );

        if (!isPasswordValid) {
            throw new UnauthorizedException(
                'Invalid email or password',
            );
        }

        // 3. Generate an administrator access token
        const accessToken = await this.jwtService.signAsync(
            {
                sub: admin.id,
                type: 'admin',
            },
            {
                secret: process.env.JWT_ADMIN_SECRET!,
                expiresIn: '10m',
            },
        );

        // 4. Return the token
        return {
            accessToken,
            tokenType: 'Bearer',
            expiresIn: 600,
        };
    }
}
