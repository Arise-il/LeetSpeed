import { describe, expect, it } from 'vitest';
import { toApiEnum, toDatabaseEnum } from './enum-mapper.js';

describe('enum mappers', () => {
  const difficultyToApi = {
    EASY: 'easy',
    MEDIUM: 'medium',
    HARD: 'hard',
  } as const;
  const difficultyToDatabase = {
    easy: 'EASY',
    medium: 'MEDIUM',
    hard: 'HARD',
  } as const;

  it('maps explicit database enum values to API values', () => {
    expect(toApiEnum('MEDIUM', difficultyToApi)).toBe('medium');
  });

  it('maps explicit API enum values to database values', () => {
    expect(toDatabaseEnum('hard', difficultyToDatabase)).toBe('HARD');
  });
});
