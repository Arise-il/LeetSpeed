import { Test, TestingModule } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
    matchParticipant: {
      aggregate: vi.fn(),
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

      prisma.matchParticipant.aggregate.mockResolvedValue({
        _avg: { wpm: 71.26, accuracy: 96.78 },
        _max: { wpm: 85 },
        _count: { _all: 3 },
      });
      prisma.matchParticipant.count.mockResolvedValue(2);
      prisma.matchParticipant.findMany.mockResolvedValue([{
        matchId: 22, wpm: 85, accuracy: 98,
        match: { endedAt: user.createdAt, maxTime: 60, paragraph: null },
      }]);
      prisma.user.count.mockResolvedValue(4);
      prisma.$transaction.mockImplementationOnce((queries) => Promise.all(queries));

      const result = await service.findPublicProfileById(1);
      expect(prisma.matchParticipant.count).toHaveBeenCalledWith({
        where: { userId: 1, match: { status: 'FINISHED' }, position: 1 },
      });

      expect(result).toEqual({
        id: 1,
        username: 'player1',
        avatarUrl: null,
        joinedAt: user.createdAt,
        eloRating: 1200,
        globalRank: 5,
        stats: {
          totalRaces: 3,
          racesWon: 2,
          bestWpm: 85,
          averageWpm: 71.3,
          averageaccuracy: 96.8,
        },
        recentGames: [{
          id: 22, playedAt: user.createdAt, mode: '60s', difficulty: null,
          numbers: false, punctuation: false, wpm: 85, accuracy: 98,
        }],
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
        items: [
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

      expect(result.items[0]).not.toHaveProperty('email');
      expect(result.items[0]).not.toHaveProperty('passwordHash');
    });
  });

  describe('getMatchHistory', () => {
    it('returns paginated finished match results for the requested user', async () => {
      const endedAt = new Date('2026-01-02T00:00:00.000Z');
      const finishedAt = new Date('2026-01-01T23:59:00.000Z');
      const participation = {
        matchId: 22,
        wpm: 85,
        accuracy: 98.5,
        position: 1,
        finishedAt,
        match: { roomId: 9, endedAt },
      };
      prisma.user.findUnique.mockResolvedValue({ id: 7 });
      prisma.$transaction.mockResolvedValue([[participation], 1]);

      const result = await service.getMatchHistory(7, { page: 2, limit: 5 });

      expect(result).toEqual({
        items: [{
          matchId: 22,
          roomId: 9,
          wpm: 85,
          accuracy: 98.5,
          position: 1,
          finishedAt,
          endedAt,
        }],
        page: 2,
        limit: 5,
        total: 1,
      });
      expect(prisma.matchParticipant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 7, match: { status: 'FINISHED' } },
          skip: 5,
          take: 5,
        }),
      );
      expect(prisma.matchParticipant.count).toHaveBeenCalledWith({
        where: { userId: 7, match: { status: 'FINISHED' } },
      });
    });

    it('throws NOT_FOUND when the requested user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.getMatchHistory(999, { page: 1, limit: 20 }),
      ).rejects.toMatchObject({
        response: { error: { code: 'NOT_FOUND', message: 'User not found.' } },
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('getLeaderboard', () => {
    it('returns paginated public users ordered by rating', async () => {
      const entries = [
        { id: 3, username: 'top-player', avatarUrl: null, eloRating: 1600 },
        { id: 4, username: 'next-player', avatarUrl: '/uploads/avatar.png', eloRating: 1500 },
      ];
      prisma.$transaction.mockResolvedValue([entries, 12]);

      const result = await service.getLeaderboard({ page: 2, limit: 2 });

      expect(result).toEqual({ items: entries, page: 2, limit: 2, total: 12 });
      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          select: { id: true, username: true, avatarUrl: true, eloRating: true },
          orderBy: [{ eloRating: 'desc' }, { id: 'asc' }],
          skip: 2,
          take: 2,
        }),
      );
      expect(result.items[0]).not.toHaveProperty('email');
      expect(result.items[0]).not.toHaveProperty('passwordHash');
    });
  });

  describe('uploadOwnAvatar', () => {
    let uploadDir: string;
    let originalUploadDir: string | undefined;
    const pngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/8ioAAAAASUVORK5CYII=',
      'base64',
    );

    beforeEach(async () => {
      originalUploadDir = process.env.UPLOAD_DIR;
      uploadDir = await mkdtemp(join(tmpdir(), 'transcendence-avatars-'));
      process.env.UPLOAD_DIR = uploadDir;
      prisma.user.findUnique.mockResolvedValue({ avatarUrl: null });
      prisma.user.update.mockResolvedValue({});
    });

    afterEach(async () => {
      await rm(uploadDir, { recursive: true, force: true });
      if (originalUploadDir === undefined) {
        delete process.env.UPLOAD_DIR;
      } else {
        process.env.UPLOAD_DIR = originalUploadDir;
      }
    });

    it('stores a detected PNG, updates the profile, and removes an old local avatar', async () => {
      const oldAvatarPath = join(uploadDir, 'old.png');
      await writeFile(oldAvatarPath, 'old avatar');
      prisma.user.findUnique.mockResolvedValue({ avatarUrl: '/uploads/old.png' });

      const result = await service.uploadOwnAvatar(1, {
        buffer: pngBuffer,
        mimetype: 'image/png',
      } as Express.Multer.File);

      expect(result.avatarUrl).toMatch(/^\/uploads\/[\w-]+\.png$/);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { avatarUrl: result.avatarUrl },
      });
      await expect(readFile(oldAvatarPath)).rejects.toMatchObject({ code: 'ENOENT' });
      expect(await readdir(uploadDir)).toEqual([result.avatarUrl.slice('/uploads/'.length)]);
    });

    it('rejects a file whose detected format disagrees with its declared MIME type', async () => {
      await expect(
        service.uploadOwnAvatar(1, {
          buffer: pngBuffer,
          mimetype: 'image/jpeg',
        } as Express.Multer.File),
      ).rejects.toThrow(AppException);

      expect(await readdir(uploadDir)).toEqual([]);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('removes the new file when the database update fails and keeps the old avatar', async () => {
      const oldAvatarPath = join(uploadDir, 'old.png');
      await writeFile(oldAvatarPath, 'old avatar');
      prisma.user.findUnique.mockResolvedValue({ avatarUrl: '/uploads/old.png' });
      prisma.user.update.mockRejectedValue(new Error('database unavailable'));

      await expect(
        service.uploadOwnAvatar(1, {
          buffer: pngBuffer,
          mimetype: 'image/png',
        } as Express.Multer.File),
      ).rejects.toThrow('database unavailable');

      expect(await readdir(uploadDir)).toEqual(['old.png']);
      expect(await readFile(oldAvatarPath, 'utf8')).toBe('old avatar');
    });

    it('removes the new file when looking up the old profile fails', async () => {
      prisma.user.findUnique.mockRejectedValue(new Error('database unavailable'));

      await expect(
        service.uploadOwnAvatar(1, {
          buffer: pngBuffer,
          mimetype: 'image/png',
        } as Express.Multer.File),
      ).rejects.toThrow('database unavailable');

      expect(await readdir(uploadDir)).toEqual([]);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('does not delete a local file when the previous avatar URL is external', async () => {
      const externalNameCollision = join(uploadDir, 'avatar.png');
      await writeFile(externalNameCollision, 'unrelated local file');
      prisma.user.findUnique.mockResolvedValue({
        avatarUrl: 'https://cdn.example.test/avatar.png',
      });

      await service.uploadOwnAvatar(1, {
        buffer: pngBuffer,
        mimetype: 'image/png',
      } as Express.Multer.File);

      expect(await readFile(externalNameCollision, 'utf8')).toBe('unrelated local file');
    });
  });
});
