import { Module } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { FriendsModule } from '../friends/friends.module.js';
import { LeaderboardController } from './leaderboard.controller.js';
import { ProfileController } from './profile.controller.js';

@Module({
  controllers: [UsersController, LeaderboardController, ProfileController],
  providers: [UsersService],
  imports: [AuthModule, FriendsModule],
})
export class UsersModule { }
