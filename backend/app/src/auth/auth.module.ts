import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthGuard } from './auth.guard.js';

@Module({
    imports: [
        ConfigModule,
        JwtModule.register({}),
        PrismaModule,
    ],
    controllers: [AuthController],
    providers: [
        AuthService,
        AuthGuard,
    ],
    exports: [AuthGuard, JwtModule]
})
export class AuthModule {}