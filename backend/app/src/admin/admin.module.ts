import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
    imports: [
        PrismaModule,
        JwtModule.register({}),
    ],
    controllers: [AdminController],
    providers: [AdminService],
})
export class AdminModule {}