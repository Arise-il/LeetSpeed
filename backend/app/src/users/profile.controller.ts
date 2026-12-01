import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthenticatedRequest } from '../auth/types.js';
import { UsersService } from './users.service.js';

@ApiTags('profile')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
@UseGuards(AuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Get the authenticated player profile and recent games' })
  @ApiOkResponse({
    description: 'The authenticated player profile, race statistics, and recent games.',
    schema: {
      example: {
        id: 42,
        username: 'ilyas',
        avatarUrl: null,
        joinedAt: '2026-09-23T12:00:00.000Z',
        eloRating: 1000,
        globalRank: 200,
        stats: {
          bestWpm: 225,
          averageWpm: 156,
          averageaccuracy: 98.2,
          racesWon: 50,
          totalRaces: 420,
        },
        recentGames: [
          {
            id: 10,
            playedAt: '2026-11-09T14:30:00.000Z',
            mode: '30s',
            difficulty: 'easy',
            numbers: false,
            punctuation: false,
            wpm: 120,
            accuracy: 99.1,
          },
        ],
      },
    },
  })
  @ApiNotFoundResponse({ description: 'The authenticated player account was not found.' })
  getProfile(@Req() req: AuthenticatedRequest) {
    return this.usersService.getPlayerProfile(req.user.id);
  }
}
