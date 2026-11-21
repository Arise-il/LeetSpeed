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
