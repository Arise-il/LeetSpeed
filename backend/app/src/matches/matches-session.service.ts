import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { MatchStatus, RoomStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

interface RoomSnapshot {
  roomId: number;
  sessionId: number | null;
  selfId: number;
  phase: 'waiting' | 'countdown' | 'running' | 'finished';
  passage: string | null;
  duration: number;
  serverNow: number;
  startAt: number | null;
  endAt: number | null;
  players: {
    id: number;
    name: string;
    progress: number;
    hasStarted: boolean;
  }[];
  selfInput: {
    typed: string;
    correctAttempts: number;
    mistakes: number;
    lastProcessedSequence: number;
  };
  ranking: unknown[] | null;
}

@Injectable()
export class MatchesSessionService implements OnModuleDestroy {
  private readonly logger = new Logger(MatchesSessionService.name);
  private readonly startTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly startedPlayersByMatch = new Map<number, Set<number>>();

  constructor(private readonly prisma: PrismaService) { }

  async isMatchParticipant(matchId: number, userId: number): Promise<boolean> {
    const participant = await this.prisma.matchParticipant.findUnique({
      where: { matchId_userId: { matchId, userId } },
      select: { id: true },
    });

    return participant !== null;
  }

  async markPlayerStarted(matchId: number, userId: number): Promise<boolean> {
    if (!await this.isMatchParticipant(matchId, userId)) return false;

    let startedPlayers = this.startedPlayersByMatch.get(matchId);
    if (!startedPlayers) {
      startedPlayers = new Set<number>();
      this.startedPlayersByMatch.set(matchId, startedPlayers);
    }
    startedPlayers.add(userId);
    return true;
  }

  hasPlayerStarted(matchId: number, userId: number): boolean {
    return this.startedPlayersByMatch.get(matchId)?.has(userId) ?? false;
  }

  async scheduleRaceStart(roomId: number, matchId: number): Promise<void> {
    const match = await this.prisma.match.findFirst({
      where: { id: matchId, roomId, status: MatchStatus.STARTING },
      select: { startedAt: true },
    });
    if (!match?.startedAt) {
      this.logger.warn(`Cannot schedule start for match ${matchId}: no starting match or start time found`);
      return;
    }

    const previousTimer = this.startTimers.get(matchId);
    if (previousTimer) clearTimeout(previousTimer);

    const delay = Math.max(0, match.startedAt.getTime() - Date.now());
    const timer = setTimeout(() => {
      this.startTimers.delete(matchId);
      void this.transitionToRacing(roomId, matchId).catch((error: unknown) => {
        this.logger.error(
          `Failed to transition match ${matchId} to racing`,
          error instanceof Error ? error.stack : undefined,
        );
      });
    }, delay);
    this.startTimers.set(matchId, timer);
  }

  onModuleDestroy(): void {
    for (const timer of this.startTimers.values()) clearTimeout(timer);
    this.startTimers.clear();
    this.startedPlayersByMatch.clear();
  }

  private async transitionToRacing(roomId: number, matchId: number): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const roomTransition = await tx.room.updateMany({
        where: {
          id: roomId,
          currentMatchId: matchId,
          status: RoomStatus.STARTING,
        },
        data: { status: RoomStatus.RACING },
      });
      if (roomTransition.count !== 1) return;

      const matchTransition = await tx.match.updateMany({
        where: {
          id: matchId,
          roomId,
          status: MatchStatus.STARTING,
        },
        data: { status: MatchStatus.RACING },
      });
      if (matchTransition.count !== 1) {
        throw new Error(`Match ${matchId} was not in the starting state`);
      }
    });
  }

  async getRoomSnapshot(roomId: number, userId: number): Promise<RoomSnapshot | null> {
    const room = await this.prisma.room.findUnique({
      where: { id: roomId },
      select: {
        id: true,
        maxTime: true,
        currentMatch: {
          select: {
            id: true,
            paragraphText: true,
            maxTime: true,
            status: true,
            startedAt: true,
            participants: {
              orderBy: { id: 'asc' },
              select: {
                userId: true,
                user: { select: { username: true } },
              },
            },
          },
        },
        participants: {
          where: { leftAt: null },
          orderBy: { joinedAt: 'asc' },
          select: {
            userId: true,
            user: { select: { username: true } },
          },
        },
      },
    });

    if (!room) return null;

    const activeRoomMember = room.participants.some(({ userId: id }) => id === userId);
    const match = room.currentMatch;

    if (match) {
      // A room member who was not included in this match must not join its
      // socket room or receive its passage and player state.
      if (!match.participants.some(({ userId: id }) => id === userId)) return null;
    } else if (!activeRoomMember) {
      // With no current match, only current room members may sync the lobby.
      return null;
    }

    const serverNow = Date.now();
    const startAt = match?.startedAt?.getTime() ?? null;
    const endAt = startAt === null ? null : startAt + (match?.maxTime ?? 0) * 1000;
    let phase: RoomSnapshot['phase'] = 'waiting';

    if (match?.status === MatchStatus.FINISHED) {
      phase = 'finished';
    } else if (match?.status === MatchStatus.RACING) {
      phase = 'running';
    } else if (match?.status === MatchStatus.STARTING && startAt !== null) {
      phase = serverNow < startAt ? 'countdown' : 'running';
    }

    const participants = match?.participants ?? room.participants;
    const snapshot: RoomSnapshot = {
      roomId: room.id,
      sessionId: match?.id ?? null,
      selfId: userId,
      phase,
      passage: match?.paragraphText ?? null,
      duration: match?.maxTime ?? room.maxTime,
      serverNow,
      startAt,
      endAt,
      players: participants.map(({ userId: id, user }) => ({
        id,
        name: user.username,
        progress: 0,
        hasStarted: match ? this.hasPlayerStarted(match.id, id) : false,
      })),
      selfInput: {
        typed: '',
        correctAttempts: 0,
        mistakes: 0,
        lastProcessedSequence: 0,
      },
      ranking: null,
    };

    return snapshot;
  }
}
