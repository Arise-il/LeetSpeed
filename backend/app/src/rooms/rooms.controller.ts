import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards, Req } from '@nestjs/common';
import { RoomsService } from './rooms.service.js';
import { CreateRoomDto } from './dto/create-room.dto.js';
import { UpdateRoomDto } from './dto/update-room.dto.js';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthenticatedRequest } from '../auth/types.js';

@UseGuards(AuthGuard)
@Controller('rooms')
export class RoomsController {
  constructor(
    private readonly roomsService: RoomsService,
  ) {}

  @Post('create')
  create(@Body() createRoomDto: CreateRoomDto, @Req() req: AuthenticatedRequest) {
    console.log('Creating room with data:', createRoomDto, 'for user ID:', req.user.id);
    return this.roomsService.create(createRoomDto, req.user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.roomsService.findOne(+id);
  }

  @Post('join')
  join(@Body() UpdateRoomDto: UpdateRoomDto, @Req() req: AuthenticatedRequest) {
    return this.roomsService.join(UpdateRoomDto, req.user.id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.roomsService.remove(+id);
  }
}
