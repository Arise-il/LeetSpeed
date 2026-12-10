import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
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

@ApiTags('matches')
@ApiBearerAuth()
@UseGuards(AuthGuard)
@Controller('matches')
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  @Get(':matchId')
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
