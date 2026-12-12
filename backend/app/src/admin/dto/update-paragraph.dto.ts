import { Transform } from 'class-transformer';
import {
  IsString,
  IsNotEmpty,
  IsIn,
  MaxLength,
  Matches,
  ValidateIf,
} from 'class-validator';

export class UpdateParagraphDto {

  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(600)
  @Matches(/^[^\p{C}\p{Zl}\p{Zp}]+$/u)
  text?: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsIn(['easy', 'medium', 'hard'])
  difficulty?: 'easy' | 'medium' | 'hard';
}