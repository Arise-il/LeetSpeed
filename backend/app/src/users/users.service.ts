import { HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AppException } from '../common/app.exception.js';
import {
  toApiDifficulty,
  toOwnProfile,
  toPublicProfile,
} from './mappers/user-profile.mapper.js';
import { SearchUsersDto } from './dto/search-users.dto.js';
import { paginated, toPaginationOptions } from '../common/pagination.js';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { basename, join } from 'node:path';
import { fileTypeFromBuffer } from 'file-type';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) { }

  async uploadOwnAvatar(id: number, file: Express.Multer.File) {
    const detected = await fileTypeFromBuffer(file.buffer);
    const extensionByMime: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    };

    if (
      !detected ||
      !extensionByMime[detected.mime] ||
      detected.mime !== file.mimetype
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'INVALID_AVATAR',
        'Avatar must be a valid JPEG, PNG, or WebP image.',
      );
    }
    const uploadDir = process.env.UPLOAD_DIR || './uploads/';
    const extension = extensionByMime[detected.mime];
    const filename = `${randomUUID()}${extension}`;
    const avatarUrl = `/uploads/${filename}`;
    const newFilePath = join(uploadDir, filename);

    try {
      await mkdir(uploadDir, { recursive: true });
      await writeFile(newFilePath, file.buffer);

      const oldAvatar = await this.prisma.user.findUnique({
        where: { id },
        select: { avatarUrl: true },
      });

      await this.prisma.user.update({
        where: { id },
        data: { avatarUrl },
      });

      const oldAvatarUrl = oldAvatar?.avatarUrl;
      const oldAvatarFilename = oldAvatarUrl?.startsWith('/uploads/')
        ? oldAvatarUrl.slice('/uploads/'.length)
        : undefined;
      const oldAvatarPath =
        oldAvatarFilename && basename(oldAvatarFilename) === oldAvatarFilename
          ? join(uploadDir, oldAvatarFilename)
          : undefined;

      if (oldAvatarPath) {
        await unlink(oldAvatarPath).catch(() => {});
      }

      return { avatarUrl };
    } catch (error) {
      await unlink(newFilePath).catch(() => {});
      throw error;
    }
  }

  async findPublicProfileById(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        eloRating: true,
        matchParticipations: {
          where: {
            match: {
              status: 'FINISHED'
            },
          },
          select: {
            match: {
              select: {
                winnerId: true,
              }
            }
          }
        },
      }
    });

    if (!user)
      throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND", "User not found");

    const matches = user.matchParticipations;
    const wins = matches.filter(
      participation => participation.match.winnerId === user.id,
    ).length;

    const stats = {
      matchesPlayed: matches.length,
      wins,
      losses: matches.length - wins,
    }

    return toPublicProfile(user, stats);
  }

  async getOwnProfile(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        eloRating: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        matchParticipations: {
          where: {
            match: {
              status: 'FINISHED'
            },
          },
          select: {
            match: {
              select: {
                winnerId: true,
              }
            }
          }
        },
      }
    });

    if (!user)
      throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND", "User not found");

    const matches = user.matchParticipations;
    const wins = matches.filter(
      participation => participation.match.winnerId === user.id,
    ).length;

    const stats = {
      matchesPlayed: matches.length,
      wins,
      losses: matches.length - wins,
    }

    return toOwnProfile(user, stats);
  }

  async updateCallerUsername(id: number, username: string) {
    await this.prisma.user.update({
      where: { id: id },
      data: { username },
    });

    return this.getOwnProfile(id);
  }

  async searchUsers(query: SearchUsersDto) {
    const options = toPaginationOptions(query);

    const where = query.search
      ? {
        username: {
          contains: query.search,
          mode: 'insensitive' as const,
        }
      } : {};

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          username: true,
          avatarUrl: true,
          eloRating: true,
          matchParticipations: {
            where: {
              match: {
                status: 'FINISHED',
              },
            },
            select: {
              match: {
                select: {
                  winnerId: true,
                },
              },
            },
          },
        },
        skip: options.skip,
        take: options.take,
        orderBy: { username: 'asc' },
      }),
      this.prisma.user.count({ where })
    ]);

    const data = users.map((user) => {
      const matchesPlayed = user.matchParticipations.length;

      const wins = user.matchParticipations.filter(
        (participation) => participation.match.winnerId === user.id,
      ).length;

      return {
        id: user.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        eloRating: user.eloRating,
        stats: {
          matchesPlayed,
          wins,
          losses: matchesPlayed - wins,
        },
      };
    });

    return paginated(data, total, options);
  }

  async getMatchHistory(userId: number, query: PaginationQueryDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'User not found.');
    }

    const options = toPaginationOptions(query);
    const where = {
      userId,
      match: { status: 'FINISHED' as const },
    };
    const [participations, total] = await this.prisma.$transaction([
      this.prisma.matchParticipant.findMany({
        where,
        select: {
          matchId: true,
          wpm: true,
          accuracy: true,
          position: true,
          finishedAt: true,
          match: {
            select: {
              roomId: true,
              endedAt: true,
            },
          },
        },
        orderBy: [
          { match: { endedAt: 'desc' } },
          { matchId: 'desc' },
        ],
        skip: options.skip,
        take: options.take,
      }),
      this.prisma.matchParticipant.count({ where }),
    ]);

    const data = participations.map(({ match, ...result }) => ({
      ...result,
      roomId: match.roomId,
      endedAt: match.endedAt,
    }));
    return paginated(data, total, options);
  }

  async getLeaderboard(query: PaginationQueryDto) {
    const options = toPaginationOptions(query);
    const where = {};
    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          username: true,
          avatarUrl: true,
          eloRating: true,
        },
        orderBy: [{ eloRating: 'desc' }, { id: 'asc' }],
        skip: options.skip,
        take: options.take,
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginated(users, total, options);
  }

  async getPlayerProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        createdAt: true,
        eloRating: true,
      },
    });
    if (!user) {
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', 'User not found.');
    }

    const finishedParticipationWhere = {
      userId,
      match: { status: 'FINISHED' as const },
    };
    const [aggregate, racesWon, recentParticipations, usersAhead] =
      await this.prisma.$transaction([
        this.prisma.matchParticipant.aggregate({
          where: finishedParticipationWhere,
          _avg: { wpm: true, accuracy: true },
          _max: { wpm: true },
          _count: { _all: true },
        }),
        this.prisma.matchParticipant.count({
          where: { ...finishedParticipationWhere, position: 1 },
        }),
        this.prisma.matchParticipant.findMany({
          where: {
            ...finishedParticipationWhere,
            match: {
              status: 'FINISHED',
              endedAt: { not: null },
            },
          },
          select: {
            matchId: true,
            wpm: true,
            accuracy: true,
            match: {
              select: {
                endedAt: true,
                maxTime: true,
                paragraph: {
                  select: {
                    difficulty: true,
                  },
                },
              },
            },
          },
          orderBy: [{ match: { endedAt: 'desc' } }, { matchId: 'desc' }],
          take: 10,
        }),
        this.prisma.user.count({
          where: {
            OR: [
              { eloRating: { gt: user.eloRating } },
              { eloRating: user.eloRating, id: { lt: user.id } },
            ],
          },
        }),
      ]);

    const roundToOneDecimal = (value: number | null) =>
      value === null ? 0 : Math.round(value * 10) / 10;

    return {
      id: user.id,
      username: user.username,
      avatarUrl: user.avatarUrl,
      joinedAt: user.createdAt,
      eloRating: user.eloRating,
      globalRank: usersAhead + 1,
      stats: {
        bestWpm: aggregate._max.wpm ?? 0,
        averageWpm: roundToOneDecimal(aggregate._avg.wpm),
        averageaccuracy: roundToOneDecimal(aggregate._avg.accuracy),
        racesWon,
        totalRaces: aggregate._count._all,
      },
      recentGames: recentParticipations.map(({ matchId, wpm, accuracy, match }) => ({
        id: matchId,
        playedAt: match.endedAt,
        mode: `${match.maxTime}s`,
        difficulty: toApiDifficulty(match.paragraph?.difficulty ?? null),
        numbers: false,
        punctuation: false,
        wpm,
        accuracy,
      })),
    };
  }
}
