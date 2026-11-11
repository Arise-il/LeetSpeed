import { HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AppException } from '../common/app.exception.js';
import { toOwnProfile, toPublicProfile } from './mappers/user-profile.mapper.js';
import { SearchUsersDto } from './dto/search-users.dto.js';
import { paginated, toPaginationOptions } from '../common/pagination.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) { }

  async getAllProfile() {
    return await this.prisma.user.findMany();
  }

  async findPublicProfileById(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        eloRating: true,
        status: true,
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

  async updateCallerUsername(callerId: number, username: string) {
    await this.prisma.user.update({
      where: { id: callerId },
      data: { username },
    });

    return this.getOwnProfile(callerId);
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
