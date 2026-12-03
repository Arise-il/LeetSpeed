import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { UsersService } from './users.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthenticatedRequest } from '../auth/types.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { AdminGuard } from '../auth/admin.guard.js';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiConflictResponse,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import 'multer';
import { avatarUploadConfig } from './avatar-upload.config.js';
import { SearchUsersDto } from './dto/search-users.dto.js';
import { FriendsService } from '../friends/friends.service.js';
import { SearchPlayersDto } from '../friends/dto/search-players.dto.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';

@ApiTags('users')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
@UseGuards(AuthGuard)
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly friendsService: FriendsService,
  ) { }

  @ApiOperation({ summary: 'Search users (admin only)' })
  @ApiOkResponse({ description: 'Paginated public user profiles.' })
  @ApiForbiddenResponse({ description: 'The caller is not an admin.' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiQuery({ name: 'search', required: false, type: String })
  @UseGuards(AdminGuard)
  @Get()
  all(@Query() query: SearchUsersDto) {
    return this.usersService.searchUsers(query);
  }

  @ApiOperation({ summary: 'Get the caller’s full profile' })
  @ApiOkResponse({ description: 'The caller’s profile and basic match statistics.' })
  @ApiNotFoundResponse({ description: 'The caller’s account was not found.' })
  @Get('me')
  me(@Req() req: AuthenticatedRequest) {
    return this.usersService.getOwnProfile(req.user.id);
  }

  @ApiOperation({ summary: 'Update the caller’s username' })
  @ApiOkResponse({ description: 'The updated caller profile.' })
  @ApiBadRequestResponse({ description: 'The username is invalid.' })
  @ApiConflictResponse({ description: 'The username is already in use.' })
  @ApiNotFoundResponse({ description: 'The caller’s account was not found.' })
  @Patch('me')
  updateMe(@Req() req: AuthenticatedRequest, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateCallerUsername(req.user.id, dto.username);
  }

  @ApiOperation({ summary: 'Search active players and show relationship state' })
  @ApiOkResponse({ description: 'Paginated public player search results.' })
  @ApiBadRequestResponse({ description: 'Search text or pagination is invalid.' })
  @ApiQuery({ name: 'search', required: true, type: String, minLength: 2 })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @Get('search')
  searchPlayers(
    @Req() req: AuthenticatedRequest,
    @Query() query: SearchPlayersDto,
  ) {
    return this.friendsService.searchPlayers(req.user.id, query);
  }

  @ApiOperation({ summary: 'Get a public user profile' })
  @ApiOkResponse({
    description: 'Public profile fields, race statistics, and recent games.',
    schema: {
      example: {
        id: 1,
        username: 'ilyas',
        avatarUrl: 'https://example.com/alex.jpg',
        joinedAt: '2024-09-12T10:30:00.000Z',
        eloRating: 1450,
        globalRank: 128,
        stats: {
          bestWpm: 0,
          averageWpm: 0,
          averageaccuracy: 0,
          racesWon: 0,
          totalRaces: 0,
        },
        recentGames: [],
      },
    },
  })
  @ApiParam({ name: 'id', type: Number, description: 'User ID' })
  @ApiBadRequestResponse({ description: 'The user ID is not a valid integer.' })
  @ApiNotFoundResponse({ description: 'The user was not found.' })
  @Get(':id')
  publicProfile(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.findPublicProfileById(id);
  }

  @ApiOperation({ summary: 'Get a user’s finished match history' })
  @ApiOkResponse({ description: 'Paginated finished match results for the user.' })
  @ApiParam({ name: 'id', type: Number, description: 'User ID' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiBadRequestResponse({ description: 'The user ID or pagination values are invalid.' })
  @ApiNotFoundResponse({ description: 'The user was not found.' })
  @Get(':id/matches')
  userMatchHistory(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: PaginationQueryDto,
  ) {
    return this.usersService.getMatchHistory(id, query);
  }

  @ApiOperation({ summary: 'Upload user avatar' })
  @ApiCreatedResponse({
    description: 'Avatar URL for the uploaded image.',
    schema: { example: { avatarUrl: '/uploads/5f9c4f4b-1234-4567-8901-23456789abcd.png' } },
  })
  @ApiBadRequestResponse({ description: 'The file is missing or not a supported image.' })
  @ApiPayloadTooLargeResponse({ description: 'The uploaded file exceeds 2 MB.' })
  @ApiNotFoundResponse({ description: 'The caller’s account was not found.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Avatar image (maximum size: 2 MB)',
        },
      },
      required: ['file'],
    },
  })
  @Post('me/avatar')
  @UseInterceptors(FileInterceptor('file', avatarUploadConfig))
  uploadAvatar(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Send the image in a multipart field named "file".');
    }
    return this.usersService.uploadOwnAvatar(req.user.id, file);
  }
}
