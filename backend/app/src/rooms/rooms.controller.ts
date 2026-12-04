import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req } from '@nestjs/common';
import { RoomsService } from './rooms.service.js';
import { CreateRoomDto } from './dto/create-room.dto.js';
import { playerStatusDto, RoomCodeDto, UpdateRoomDto } from './dto/update-room.dto.js';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthenticatedRequest } from '../auth/types.js';
import { InvitePlayerDto } from './dto/invite-player.dto.js';

@UseGuards(AuthGuard)
@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly roomsService: RoomsService,
  ) { }

  @Get('me')
  async getMyActiveRoom(@Req() req: AuthenticatedRequest) {
    return this.roomsService.getMyActiveRoom(req.user.id);
  }

  @Post('create')
  async create(@Body() createRoomDto: CreateRoomDto, @Req() req: AuthenticatedRequest) {
    return await this.roomsService.create(createRoomDto, req.user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.roomsService.findOne(+id);
  }

  @Post('join')
  async join(@Body() roomCodeDto: RoomCodeDto, @Req() req: AuthenticatedRequest) {
    return await this.roomsService.join(roomCodeDto, req.user.id);
  }

  @Post(':id/invite')
  async invitePlayer(@Body() invitePlayerDto: InvitePlayerDto, @Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return await this.roomsService.invitePlayer(req.user.id, +id, invitePlayerDto.receiverUserId);
  }

  @Patch(':id')
  async edit(@Body() UpdateRoomDto: UpdateRoomDto, @Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return await this.roomsService.edit(+id, UpdateRoomDto, req.user.id);
  }

  @Post(':id/ready')
  async ready(@Body() playerStatusDto: playerStatusDto, @Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return await this.roomsService.ready(playerStatusDto, +id, req.user.id);
  }

  @Post(':id/leave')
  async leave(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return await this.roomsService.leave(+id, req.user.id);
  }

  @Post(':id/start')
  async start(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return await this.roomsService.start(+id, req.user.id);
  }
}
