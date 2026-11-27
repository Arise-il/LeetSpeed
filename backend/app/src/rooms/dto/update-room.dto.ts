import { PartialType } from '@nestjs/swagger';
import { CreateRoomDto } from './create-room.dto.js';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';

export class UpdateRoomDto extends PartialType(CreateRoomDto) {  }

export class playerStatusDto {
  @IsString()
  @IsNotEmpty()
  isReady: string;
}

export class RoomCodeDto {
  @Transform(({ value }) => value.trim())
  @IsString()
  @IsNotEmpty()
  roomCode: string;
}