import { describe, beforeEach, expect, it, vi } from 'vitest';
import { AppException } from '../common/app.exception.js';
import { MatchStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MatchesService } from './matches.service.js';

const prisma = {
  match: { findFirst: vi.fn() },
};

describe('MatchesService.getMatchForParticipant', () => {
  let service: MatchesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new MatchesService(prisma as unknown as PrismaService);
  });

  it('returns the stored paragraph and players for a participant', async () => {
    const startedAt = new Date('2026-12-01T12:00:00.000Z');
    prisma.match.findFirst.mockResolvedValue({
      id: 500,
      roomId: 42,
      paragraphId: null,
      paragraphText: 'The exact custom text.',
      maxTime: 60,
      status: MatchStatus.RACING,
      startedAt,
      participants: [
        {
          userId: 7,
          user: { username: 'Othman', avatarUrl: null },
        },
        {
          userId: 9,
          user: { username: 'Sara', avatarUrl: '/uploads/sara.png' },
        },
      ],
    });

    const result = await service.getMatchForParticipant(500, 7);

    expect(prisma.match.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 500, participants: { some: { userId: 7 } } },
      }),
    );
    expect(result).toEqual({
      matchId: 500,
      roomId: 42,
      status: 'racing',
      paragraph: { paragraphId: null, text: 'The exact custom text.' },
      maxTime: 60,
      startedAt,
      players: [
        { id: 7, name: 'Othman', avatarUrl: null },
        { id: 9, name: 'Sara', avatarUrl: '/uploads/sara.png' },
      ],
    });
    expect(result.players[0]).not.toHaveProperty('email');
  });

  it('returns MATCH_NOT_FOUND for an unknown match or nonparticipant', async () => {
    prisma.match.findFirst.mockResolvedValue(null);

    const error = await service
      .getMatchForParticipant(500, 99)
      .catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(AppException);
    if (error instanceof AppException) {
      expect(error.getStatus()).toBe(404);
      expect(error.getResponse()).toEqual({
        error: { code: 'MATCH_NOT_FOUND', message: 'Match not found.' },
      });
    }
  });
});
