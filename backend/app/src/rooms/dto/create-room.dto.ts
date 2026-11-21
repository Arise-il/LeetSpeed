import { Transform } from 'class-transformer';
import { Difficulty, ParagraphMode } from '../../generated/prisma/enums.js';
import {
    IsString,
    IsNotEmpty,
    IsIn,
    IsNumber,
    Min,
    Max,
    ValidateIf,
    IsEnum,
} from 'class-validator';

export class CreateRoomDto {
    @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value
    )
    @ValidateIf((o) => o.paragraphMode === ParagraphMode.CUSTOM)
    @IsString()
    @IsNotEmpty()
    paragraph?: string;

    @Transform(({ value }) =>
    typeof value === 'string'
        ? value.trim().toUpperCase()
        : value
    )
    @IsEnum(ParagraphMode)
    paragraphMode!: ParagraphMode;

    @Transform(({ value }) =>
    typeof value === 'string'
        ? value.trim().toUpperCase()
        : value
    )
    @IsEnum(Difficulty)
    difficulty!: Difficulty;

    @IsNumber()
    @Min(1)
    @Max(1000)
    maxTime!: number;

    @IsNumber()
    @Min(1)
    @Max(4)
    maxPlayers!: number;
}