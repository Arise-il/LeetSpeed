import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('leaderboard')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
@UseGuards(AuthGuard)
@Controller()
export class LeaderboardController {
  constructor(private readonly usersService: UsersService) {}

  @ApiOperation({ summary: 'Get users ranked by Elo rating' })
  @ApiOkResponse({ description: 'Paginated public leaderboard entries.' })
  @ApiBadRequestResponse({ description: 'Pagination values are invalid.' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @Get('leaderboard')
  leaderboard(@Query() query: PaginationQueryDto) {
    return this.usersService.getLeaderboard(query);
  }
}
