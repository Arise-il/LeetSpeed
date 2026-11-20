import { FileTypeValidator, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AppException } from '../common/app.exception.js';
import { toOwnProfile, toPublicProfile } from './mappers/user-profile.mapper.js';
import { SearchUsersDto } from './dto/search-users.dto.js';
import { paginated, toPaginationOptions } from '../common/pagination.js';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { basename, join } from 'node:path';
import { fileTypeFromBuffer } from 'file-type';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) { }

  async findAll() {
    return this.prisma.user.findMany();
  }
  async uploadOwnAvatar(id: number, file: Express.Multer.File) {

    const detected = await fileTypeFromBuffer(file.buffer);

    if (!detected || !['image/jpeg', 'image/png', 'image/webp'].includes(detected.mime)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'INVALID_AVATAR',
        'Avatar must be a valid JPEG, PNG, or WebP image.',
      );
    }
    const uploadDir = process.env.UPLOAD_DIR || './uploads/';

    const extension = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    }[file.mimetype];

    const filename = `${randomUUID()}${extension}`;
    const avatarUrl = `/uploads/${filename}`;

    await mkdir(uploadDir, { recursive: true });
    await writeFile(join(uploadDir, filename), file.buffer);

    try {
      const oldAvatar = await this.prisma.user.findUnique({
        where: { id },
        select: { avatarUrl: true },
      });


      await this.prisma.user.update({
        where: { id },
        data: { avatarUrl },
      });

      if (oldAvatar?.avatarUrl) {
        await unlink(join(uploadDir, basename(oldAvatar.avatarUrl))).catch(() => { });
      }

      return { avatarUrl };
    } catch (error) {
      await unlink(join(uploadDir, basename(avatarUrl))).catch(() => { });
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
}
