import { HttpStatus, Injectable } from '@nestjs/common';
import { Difficulty } from '../generated/prisma/client.js';
import { AppException } from '../common/app.exception.js';
import { toApiEnum } from '../common/enum-mapper.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface PracticePassages {
  easy: string[];
  medium: string[];
  hard: string[];
}

const difficultyToApi: Record<Difficulty, keyof PracticePassages> = {
  [Difficulty.EASY]: 'easy',
  [Difficulty.MEDIUM]: 'medium',
  [Difficulty.HARD]: 'hard',
};

@Injectable()
export class PracticeService {
  constructor(private readonly prisma: PrismaService) {}

  async getPassages(): Promise<PracticePassages> {
    const rows = await this.prisma.paragraph.findMany({
      where: {
        language: 'en',
        text: { not: '' },
      },
      select: {
        text: true,
        difficulty: true,
      },
      orderBy: { id: 'asc' },
    });

    const passages: PracticePassages = {
      easy: [],
      medium: [],
      hard: [],
    };

    for (const row of rows) {
      if (row.text.trim().length === 0) continue;
      const difficulty = toApiEnum(row.difficulty, difficultyToApi);
      passages[difficulty].push(row.text);
    }

    const missingDifficulties = Object.entries(passages)
      .filter(([, values]) => values.length === 0)
      .map(([difficulty]) => difficulty);

    if (missingDifficulties.length > 0) {
      throw new AppException(
        HttpStatus.SERVICE_UNAVAILABLE,
        'PRACTICE_PASSAGES_UNAVAILABLE',
        `English practice passages are missing for: ${missingDifficulties.join(', ')}.`,
      );
    }

    return passages;
  }
}
