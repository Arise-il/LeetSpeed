import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AdminRefreshDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  refreshToken: string;
}
