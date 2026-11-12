import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { AppException } from '../common/app.exception.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let service: UsersService;

  const prisma = {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  const user = {
    id: 1,
    username: 'player1',
    email: 'player1@example.test',
    passwordHash: 'secret-password-hash',
    refreshTokenHash: 'secret-refresh-hash',
    avatarUrl: null,
    role: 'PLAYER',
    status: 'ACTIVE',
    eloRating: 1200,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    matchParticipations: [
      { match: { winnerId: 1 } },
      { match: { winnerId: 2 } },
      { match: { winnerId: 1 } },
    ],
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('findPublicProfileById', () => {
    it('returns a public profile with correct statistics', async () => {
      prisma.user.findUnique.mockResolvedValue(user);

      const result = await service.findPublicProfileById(1);

      expect(result).toEqual({
        id: 1,
        username: 'player1',
        avatarUrl: null,
        eloRating: 1200,
        stats: {
          matchesPlayed: 3,
          wins: 2,
          losses: 1,
        },
      });

      expect(result).not.toHaveProperty('email');
      expect(result).not.toHaveProperty('passwordHash');
      expect(result).not.toHaveProperty('refreshTokenHash');
    });

    it('throws NOT_FOUND when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.findPublicProfileById(999),
      ).rejects.toThrow(AppException);
    });
  });

  describe('getOwnProfile', () => {
    it('returns the owner profile with correct statistics', async () => {
      prisma.user.findUnique.mockResolvedValue(user);

      const result = await service.getOwnProfile(1);

      expect(result).toMatchObject({
        id: 1,
        username: 'player1',
        email: 'player1@example.test',
        role: 'PLAYER',
        status: 'ACTIVE',
        stats: {
          matchesPlayed: 3,
          wins: 2,
          losses: 1,
        },
      });

      expect(result).not.toHaveProperty('passwordHash');
      expect(result).not.toHaveProperty('refreshTokenHash');
    });
  });

  describe('updateCallerUsername', () => {
    it('updates the username and returns the updated profile', async () => {
      prisma.user.update.mockResolvedValue({});
      prisma.user.findUnique.mockResolvedValue({
        ...user,
        username: 'new-player',
      });

      const result = await service.updateCallerUsername(
        1,
        'new-player',
      );

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { username: 'new-player' },
      });

      expect(result.username).toBe('new-player');
    });
  });

  describe('searchUsers', () => {
    it('returns paginated public profiles with statistics', async () => {
      prisma.user.findMany.mockResolvedValue([user]);
      prisma.user.count.mockResolvedValue(1);
      prisma.$transaction.mockResolvedValue([[user], 1]);

      const result = await service.searchUsers({
        page: 1,
        limit: 10,
        search: 'player',
      });

      expect(result).toEqual({
        data: [
          {
            id: 1,
            username: 'player1',
            avatarUrl: null,
            eloRating: 1200,
            stats: {
              matchesPlayed: 3,
              wins: 2,
              losses: 1,
            },
          },
        ],
        page: 1,
        limit: 10,
        total: 1,
      });

      expect(result.data[0]).not.toHaveProperty('email');
      expect(result.data[0]).not.toHaveProperty('passwordHash');
    });
  });
});
