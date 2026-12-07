import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { GoogleStrategy } from './oauth.strategy.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthGuard } from './auth.guard.js';
import { TokenService } from './token.service.js';
import { RoomStateModule } from '../rooms/room-state.module.js';

@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
    PrismaModule,
    PassportModule,
    RoomStateModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthGuard,
    GoogleStrategy,
    TokenService,
  ],
  exports: [AuthGuard, JwtModule, TokenService],
})
export class AuthModule {}