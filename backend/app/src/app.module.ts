import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { HealthModule } from './health/health.module.js';
import { configValidationSchema } from './config/config.validation.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { RoomsModule } from './rooms/rooms.module.js';
import { FriendsModule } from './friends/friends.module.js';
import { SocketModule } from './socket/socket.module.js';
import { PracticeModule } from './practice/practice.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { MatchesModule } from './matches/matches.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: configValidationSchema,
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    FriendsModule,
    UsersModule,
    RoomsModule,
    SocketModule,
    PracticeModule,
    NotificationsModule,
    MatchesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
