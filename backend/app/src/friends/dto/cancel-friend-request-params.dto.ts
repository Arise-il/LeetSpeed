import { Type } from 'class-transformer';
import { IsInt, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CancelFriendRequestParamsDto {
  @ApiProperty({ description: 'Positive friend request ID', example: 42 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  requestId!: number;
}
