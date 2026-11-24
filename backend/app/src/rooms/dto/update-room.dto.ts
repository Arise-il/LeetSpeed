import { PartialType } from '@nestjs/swagger';
import { CreateRoomDto } from './create-room.dto.js';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString } from 'class-validator';

export class UpdateRoomDto extends PartialType(CreateRoomDto) {
        @Transform(({ value }) =>
        typeof value === 'string' ? value.trim() : value
        )
        @IsString()
        @IsNotEmpty()
        roomCode?: string;
}

export class playerStatusDto {
  @IsString()
  @IsNotEmpty()
  isReady: string;
}