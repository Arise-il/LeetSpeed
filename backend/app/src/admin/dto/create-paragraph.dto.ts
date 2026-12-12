import { Transform } from 'class-transformer';

import {
  IsString,
  IsNotEmpty,
  IsIn,
  MaxLength,
  Matches,
  Validate,
} from 'class-validator';

import {
  ParagraphDifficultyValidator,
} from '../validators/paragraph-difficulty.validator.js';

export class CreateParagraphDto {

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(600)
  @Matches(/^[^\p{C}\p{Zl}\p{Zp}]+$/u, {
    message: 'Paragraph must not contain control characters or line breaks.',
  })
  @Validate(ParagraphDifficultyValidator)
  text!: string;

  @IsIn(['easy', 'medium', 'hard'])
  difficulty!: 'easy' | 'medium' | 'hard';
}