import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthenticatedRequest } from '../auth/types.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { CreateFriendRequestDto } from './dto/create-friend-request.dto.js';
import { CancelFriendRequestParamsDto } from './dto/cancel-friend-request-params.dto.js';
import { FriendRequestsQueryDto } from './dto/friend-requests-query.dto.js';
import { FriendsService } from './friends.service.js';

@ApiTags('friends')
@ApiBearerAuth()
@ApiBadRequestResponse({ description: 'Invalid query, body, or numeric route ID.' })
@ApiForbiddenResponse({ description: 'The caller is not allowed to resolve this request.' })
@ApiConflictResponse({ description: 'The relationship or request is already in a conflicting state.' })
@ApiNotFoundResponse({ description: 'The requested user, request, or friendship was not found.' })
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' })
@UseGuards(AuthGuard)
@Controller('friends')
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) { }

  @Get()
  @ApiOperation({ summary: 'List the caller’s accepted friends' })
  @ApiOkResponse({ description: 'Paginated friend summaries.' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 5 })
  listFriends(
    @Req() req: AuthenticatedRequest,
    @Query() query: PaginationQueryDto,
  ) {
    return this.friendsService.listFriends(req.user.id, query);
  }

  @Get('requests')
  @ApiOperation({ summary: 'List incoming or outgoing pending requests' })
  @ApiOkResponse({ description: 'Paginated pending request summaries.' })
  @ApiQuery({ name: 'direction', required: false, enum: ['incoming', 'outgoing'], example: 'incoming' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 2 })
  listRequests(
    @Req() req: AuthenticatedRequest,
    @Query() query: FriendRequestsQueryDto,
  ) {
    return this.friendsService.listRequests(req.user.id, query);
  }

  @Post('requests')
  @ApiOperation({ summary: 'Send a friend request' })
  @ApiBody({ type: CreateFriendRequestDto })
  @ApiCreatedResponse({ description: 'The created friend request.' })
  sendRequest(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateFriendRequestDto,
  ) {
    return this.friendsService.sendRequest(req.user.id, dto.receiverUserId);
  }

  @Post('requests/:requestId/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept an incoming friend request' })
  @ApiParam({ name: 'requestId', type: Number })
  @ApiOkResponse({ description: 'The request is accepted and the friend ID is returned.' })
  @ApiNotFoundResponse({ description: 'The request does not exist.' })
  acceptRequest(
    @Req() req: AuthenticatedRequest,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.friendsService.acceptRequest(req.user.id, requestId);
  }

  @Post('requests/:requestId/decline')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Decline an incoming friend request' })
  @ApiParam({ name: 'requestId', type: Number })
  @ApiOkResponse({ description: 'The request is declined.' })
  @ApiNotFoundResponse({ description: 'The request does not exist.' })
  declineRequest(
    @Req() req: AuthenticatedRequest,
    @Param('requestId', ParseIntPipe) requestId: number,
  ) {
    return this.friendsService.declineRequest(req.user.id, requestId);
  }

  @Post('requests/:requestId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an outgoing pending friend request' })
  @ApiParam({ name: 'requestId', type: Number, description: 'Positive friend request ID.' })
  @ApiOkResponse({
    description: 'The outgoing request was cancelled.',
    schema: { example: { requestId: 42, status: 'CANCELLED' } },
  })
  cancelRequest(
    @Req() req: AuthenticatedRequest,
    @Param() params: CancelFriendRequestParamsDto,
  ) {
    return this.friendsService.cancelRequest(req.user.id, params.requestId);
  }

  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove an accepted friend' })
  @ApiParam({ name: 'userId', type: Number, description: 'The other user’s ID.' })
  @ApiNoContentResponse({ description: 'The friendship was removed.' })
  @ApiNotFoundResponse({ description: 'No accepted friendship exists.' })
  async removeFriend(
    @Req() req: AuthenticatedRequest,
    @Param('userId', ParseIntPipe) userId: number,
  ): Promise<void> {
    await this.friendsService.removeFriend(req.user.id, userId);
  }
}
