import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req } from '@nestjs/common';
import { RoomsService } from './rooms.service.js';
import { CreateRoomDto } from './dto/create-room.dto.js';
import { playerStatusDto, UpdateRoomDto } from './dto/update-room.dto.js';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthenticatedRequest } from '../auth/types.js';

@UseGuards(AuthGuard)
@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly roomsService: RoomsService,
  ) {}

  @Post('create')
  async create(@Body() createRoomDto: CreateRoomDto, @Req() req: AuthenticatedRequest) {
    console.log('Creating room with data:', createRoomDto, 'for user ID:', req.user.id);
    return await this.roomsService.create(createRoomDto, req.user.id);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return await this.roomsService.findOne(+id);
  }

  @Post('join')
  async join(@Body() UpdateRoomDto: UpdateRoomDto, @Req() req: AuthenticatedRequest) {
    return await this.roomsService.join(UpdateRoomDto, req.user.id);
  }

  @Patch(':id')
  async edit(@Body() UpdateRoomDto: UpdateRoomDto, @Param('id') id: string) {
    return await this.roomsService.edit(+id, UpdateRoomDto);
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
