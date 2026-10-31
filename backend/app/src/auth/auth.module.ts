import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtStrategy } from './Auth-jwt.strategy.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AdminModule } from '../admin/admin.module.js';
import { UserOrAdminGuard } from './user-or-admin.guard.js';

@Module({
  imports: [PrismaModule, AdminModule, PassportModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, UserOrAdminGuard],
  exports: [UserOrAdminGuard],
})
export class AuthModule {}
