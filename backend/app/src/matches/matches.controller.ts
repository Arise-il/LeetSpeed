import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthenticatedRequest } from '../auth/types.js';
import { MatchesService } from './matches.service.js';
import { QuickRaceService } from './quick-race.service.js';

@ApiTags('matches')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller()
export class MatchesController {
  constructor(
    private readonly matchesService: MatchesService,
    private readonly quickRaceService: QuickRaceService,
  ) {}

  @Post('match/join')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Join or recover a Quick Race search' })
  @ApiOkResponse({
    description: 'The authenticated player’s searching or matched state.',
    schema: {
      oneOf: [
        {
          example: {
            status: 'searching',
            queueId: 'queue-123',
            joinedAt: '2026-12-09T15:00:00.000Z',
            expiresAt: '2026-12-09T15:02:00.000Z',
          },
        },
        {
          example: {
            status: 'matched',
            queueId: 'queue-123',
            sessionId: 42,
            opponent: { id: 15, username: 'player2', avatarUrl: null, eloRating: 1250 },
          },
        },
      ],
    },
  })
  @ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
  @ApiConflictResponse({ description: 'The player is in a room or no race paragraph is available.' })
  joinQuickRace(@Req() request: AuthenticatedRequest) {
    return this.quickRaceService.join(request.user.id);
  }

  @Get('matches/:matchId')
  @ApiOperation({ summary: 'Get a match for one of its participants' })
  @ApiParam({ name: 'matchId', type: Number, example: 500 })
  @ApiOkResponse({
    description: 'The stored match paragraph and players.',
    schema: {
      example: {
        matchId: 500,
        roomId: 42,
        status: 'starting',
        paragraph: {
          paragraphId: 12,
          text: 'The quick brown fox jumps over the lazy dog.',
        },
        maxTime: 60,
        startedAt: null,
        players: [
          { id: 1, name: 'Othman', avatarUrl: null },
          { id: 2, name: 'Sara', avatarUrl: '/uploads/sara.png' },
        ],
      },
    },
  })
  @ApiBadRequestResponse({ description: 'The matchId path parameter must be an integer.' })
  @ApiUnauthorizedResponse({ description: 'A valid access token is required.' })
  @ApiNotFoundResponse({ description: 'The match does not exist or the caller is not a participant.' })
  getMatch(
    @Param('matchId', ParseIntPipe) matchId: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.matchesService.getMatchForParticipant(matchId, request.user.id);
  }
}
