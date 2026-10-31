import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AdminJwtStrategy } from './admin-jwt.strategy.js';
import { AdminJwtGuard } from './admin-jwt.guard.js';
import { AdminAuthorizationGuard } from './admin-authorization.guard.js';

@Module({
  imports: [PrismaModule, PassportModule, JwtModule.register({})],
  controllers: [AdminController],
  providers: [
    AdminService,
    AdminJwtStrategy,
    AdminJwtGuard,
    AdminAuthorizationGuard,
  ],
  exports: [AdminJwtGuard, AdminAuthorizationGuard],
})
export class AdminModule {}
