import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';

export class SearchPlayersDto extends PaginationQueryDto {
  @ApiProperty({
    description: 'Case-insensitive username search; at least 2 characters.',
    example: 'ali',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2)
  @MaxLength(30)
  username!: string;
}
