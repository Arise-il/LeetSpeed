import { HttpStatus, Injectable } from '@nestjs/common';
import { MatchStatus } from '../generated/prisma/enums.js';
import { AppException } from '../common/app.exception.js';
import { PrismaService } from '../prisma/prisma.service.js';

type ApiMatchStatus = 'starting' | 'racing' | 'finished' | 'aborted';

const matchStatusToApi: Record<MatchStatus, ApiMatchStatus> = {
  [MatchStatus.STARTING]: 'starting',
  [MatchStatus.RACING]: 'racing',
  [MatchStatus.FINISHED]: 'finished',
  [MatchStatus.ABORTED]: 'aborted',
};

@Injectable()
export class MatchesService {
  constructor(private readonly prisma: PrismaService) { }

  async getMatchForParticipant(matchId: number, userId: number) {
    const match = await this.prisma.match.findFirst({
      where: {
        id: matchId,
        participants: { some: { userId } },
      },
      select: {
        id: true,
        roomId: true,
        paragraphId: true,
        paragraphText: true,
        maxTime: true,
        status: true,
        startedAt: true,
        participants: {
          orderBy: { id: 'asc' },
          select: {
            userId: true,
            user: { select: { username: true, avatarUrl: true } },
          },
        },
      },
    });

    if (!match) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'MATCH_NOT_FOUND',
        'Match not found.',
      );
    }

    return {
      matchId: match.id,
      roomId: match.roomId,
      status: matchStatusToApi[match.status],
      paragraph: {
        paragraphId: match.paragraphId,
        text: match.paragraphText,
      },
      maxTime: match.maxTime,
      startedAt: match.startedAt,
      players: match.participants.map((participant) => ({
        id: participant.userId,
        name: participant.user.username,
        avatarUrl: participant.user.avatarUrl,
      })),
    };
  }
}
