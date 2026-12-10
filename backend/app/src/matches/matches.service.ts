import { HttpStatus, Injectable } from '@nestjs/common';
import { MatchStatus, RoomStatus } from '../generated/prisma/enums.js';
import { AppException } from '../common/app.exception.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface MatchFinalParticipantResult {
  userId: number;
  wpm: number;
  accuracy: number;
  position: number;
  finishedAt: Date | null;
}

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

  async finalizeMatch(
    matchId: number,
    results: MatchFinalParticipantResult[],
    winnerId: number | null,
    endedAt: Date,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const match = await tx.match.findUnique({
        where: { id: matchId },
        select: { roomId: true },
      });
      if (!match) return false;

      // Claim finalization first. Only one caller can change an active match.
      const finishedMatch = await tx.match.updateMany({
        where: {
          id: matchId,
          status: { in: [MatchStatus.STARTING, MatchStatus.RACING] },
        },
        data: {
          status: MatchStatus.FINISHED,
          winnerId,
          endedAt,
        },
      });
      if (finishedMatch.count !== 1) return false;

      for (const result of results) {
        const participantUpdate = await tx.matchParticipant.updateMany({
          where: { matchId, userId: result.userId },
          data: {
            wpm: result.wpm,
            accuracy: result.accuracy,
            position: result.position,
            finishedAt: result.finishedAt,
          },
        });
        if (participantUpdate.count !== 1) {
          throw new Error(`Participant ${result.userId} is missing from match ${matchId}`);
        }
      }

      if (match.roomId !== null) {
        const roomUpdate = await tx.room.updateMany({
          where: {
            id: match.roomId,
            currentMatchId: matchId,
            status: { in: [RoomStatus.STARTING, RoomStatus.RACING] },
          },
          data: { status: RoomStatus.WAITING, currentMatchId: null },
        });
        if (roomUpdate.count === 1) {
          await tx.roomParticipant.updateMany({
            where: { roomId: match.roomId, leftAt: null },
            data: { isReady: false },
          });
        }
      }

      return true;
    });
  }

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
