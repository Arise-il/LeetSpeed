import { forwardRef, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { randomUUID } from 'node:crypto';
import { MatchStatus, RoomStatus } from '../generated/prisma/enums.js';
import { AppException } from '../common/app.exception.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MatchGateway } from '../socket/match.gateway.js';

const SEARCH_DURATION_MS = 120_000;
const COUNTDOWN_MS = 6_000;
const QUICK_RACE_MAX_TIME_SECONDS = 60;
const MATCHMAKING_POLL_MS = 2_000;

type PlayerSummary = {
  id: number;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
};

type ActiveMatchRecord = {
  id: number;
  participants: { user: PlayerSummary }[];
};

type SearchingQueueEntry = {
  status: 'searching';
  user: PlayerSummary;
  queueId: string;
  joinedAt: Date;
  expiresAt: Date;
  timeout: ReturnType<typeof setTimeout>;
};

type MatchedQueueEntry = {
  status: 'matched';
  queueId: string;
  sessionId: number;
  opponent: PlayerSummary;
};

type TerminalQueueEntry = {
  status: 'cancelled' | 'timeout';
  queueId: string;
};

type QueueEntry = SearchingQueueEntry | MatchedQueueEntry | TerminalQueueEntry;

@Injectable()
export class QuickRaceService {
  private readonly logger = new Logger(QuickRaceService.name);
  private readonly entriesByUser = new Map<number, QueueEntry>();
  private operation = Promise.resolve();
  private isSweeping = false;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => MatchGateway))
    private readonly matchGateway: MatchGateway,
  ) { }

  join(userId: number) {
    return this.withQueueLock(() => this.joinLocked(userId));
  }

  leave(userId: number, queueId: unknown) {
    return this.withQueueLock(async () => {
      if (typeof queueId !== 'string' || queueId.length === 0 || queueId.length > 128) {
        throw new AppException(HttpStatus.BAD_REQUEST, 'INVALID_REQUEST', 'A valid queueId is required.');
      }

      const entry = this.entriesByUser.get(userId);
      if (!entry) {
        const activeMatch = await this.findActiveMatch(userId);
        if (activeMatch?.participants[0] && queueId === `active-${activeMatch.id}-${userId}`) {
          return this.activeMatchResponse(userId, activeMatch);
        }
      }
      if (!entry || entry.queueId !== queueId) {
        throw new AppException(HttpStatus.CONFLICT, 'QUEUE_MISMATCH', 'The queueId does not match the current search.');
      }

      if (entry.status === 'matched') return this.matchedResponse(entry);
      if (entry.status !== 'searching') {
        return { status: entry.status, queueId: entry.queueId };
      }

      clearTimeout(entry.timeout);
      const cancelled: TerminalQueueEntry = { status: 'cancelled', queueId: entry.queueId };
      this.entriesByUser.set(userId, cancelled);
      return { status: cancelled.status, queueId: cancelled.queueId };
    });
  }

  getStatus(userId: number) {
    return this.withQueueLock(async () => {
      let entry = this.entriesByUser.get(userId);
      if (entry?.status === 'matched') {
        const activeMatch = await this.findActiveMatch(userId);
        if (activeMatch?.id !== entry.sessionId) {
          this.entriesByUser.delete(userId);
          entry = undefined;
        }
      }
      if (entry?.status === 'searching' && entry.expiresAt.getTime() <= Date.now()) {
        clearTimeout(entry.timeout);
        const timedOut: TerminalQueueEntry = { status: 'timeout', queueId: entry.queueId };
        this.entriesByUser.set(userId, timedOut);
        this.matchGateway.publishMatchmakingTimeout(userId, entry.queueId);
        return { status: timedOut.status, queueId: timedOut.queueId };
      }
      if (entry?.status === 'searching') return this.searchingResponse(entry);
      if (entry?.status === 'matched') return this.matchedResponse(entry);
      if (entry) return { status: entry.status, queueId: entry.queueId };

      const activeMatch = await this.findActiveMatch(userId);
      if (activeMatch?.participants[0]) {
        return this.activeMatchResponse(userId, activeMatch);
      }
      return { status: 'idle' as const };
    });
  }

  private async joinLocked(userId: number) {
    const current = this.entriesByUser.get(userId);
    if (current?.status === 'searching' && current.expiresAt.getTime() > Date.now()) {
      return this.searchingResponse(current);
    }
    if (current?.status === 'matched') {
      const activeMatch = await this.findActiveMatch(userId);
      if (activeMatch?.id === current.sessionId) return this.matchedResponse(current);
      this.entriesByUser.delete(userId);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, avatarUrl: true, eloRating: true },
    });
    if (!user) {
      throw new AppException(HttpStatus.UNAUTHORIZED, 'UNAUTHENTICATED', 'Authentication is required.');
    }

    const privateRoomMembership = await this.prisma.roomParticipant.findFirst({
      where: { userId, leftAt: null, room: { status: { not: RoomStatus.CLOSED } } },
      select: { id: true },
    });
    if (privateRoomMembership) {
      throw new AppException(HttpStatus.CONFLICT, 'ALREADY_IN_ROOM', 'Leave your current room before starting a Quick Race.');
    }

    const activeMatch = await this.findActiveMatch(userId);
    if (activeMatch?.participants[0]) {
      return this.activeMatchResponse(userId, activeMatch);
    }

    const now = new Date();
    const entry: SearchingQueueEntry = {
      status: 'searching',
      user,
      queueId: randomUUID(),
      joinedAt: now,
      expiresAt: new Date(now.getTime() + SEARCH_DURATION_MS),
      timeout: setTimeout(() => this.expire(userId, now.getTime()), SEARCH_DURATION_MS),
    };

    const waiting = this.getWaitingEntries(now).filter((c) => c.user.id !== userId);
    const opponent = waiting.find((candidate) => this.ratingsAreCompatible(entry, candidate, now));

    if (!opponent) {
      this.entriesByUser.set(userId, entry);
      return this.searchingResponse(entry);
    }

    const ownMatched = await this.pairEntries(entry, opponent);
    return this.matchedResponse(ownMatched);
  }

  private async findActiveMatch(userId: number): Promise<ActiveMatchRecord | null> {
    return this.prisma.match.findFirst({
      where: {
        roomId: null,
        status: { in: [MatchStatus.STARTING, MatchStatus.RACING] },
        participants: { some: { userId } },
      },
      select: {
        id: true,
        participants: {
          where: { userId: { not: userId } },
          take: 1,
          select: {
            user: { select: { id: true, username: true, avatarUrl: true, eloRating: true } },
          },
        },
      },
    });
  }

  private activeMatchResponse(
    userId: number,
    match: ActiveMatchRecord,
  ) {
    return {
      status: 'matched' as const,
      queueId: `active-${match.id}-${userId}`,
      sessionId: match.id,
      opponent: match.participants[0]!.user,
    };
  }

  private async createRoomlessMatch(firstUserId: number, secondUserId: number) {
    return this.prisma.$transaction(async (tx) => {
      const paragraphs = await tx.paragraph.findMany({
        select: { id: true, text: true },
      });
      if (paragraphs.length === 0) {
        throw new AppException(HttpStatus.CONFLICT, 'NO_PARAGRAPH_AVAILABLE', 'No paragraph is available for a Quick Race.');
      }
      const paragraph = paragraphs[Math.floor(Math.random() * paragraphs.length)];
      return tx.match.create({
        data: {
          roomId: null,
          paragraphId: paragraph.id,
          paragraphText: paragraph.text,
          maxTime: QUICK_RACE_MAX_TIME_SECONDS,
          status: MatchStatus.STARTING,
          startedAt: new Date(Date.now() + COUNTDOWN_MS),
          participants: {
            create: [{ userId: firstUserId }, { userId: secondUserId }],
          },
        },
        select: { id: true },
      });
    });
  }

  private ratingsAreCompatible(a: SearchingQueueEntry, b: SearchingQueueEntry, now: Date): boolean {
    const ratingRange = (entry: SearchingQueueEntry) => {
      const seconds = Math.floor((now.getTime() - entry.joinedAt.getTime()) / 1000);
      if (seconds < 15) return 100;
      if (seconds < 30) return 200;
      if (seconds < 60) return 400;
      return 800;
    };
    const difference = Math.abs(a.user.eloRating - b.user.eloRating);
    return difference <= ratingRange(a) && difference <= ratingRange(b);
  }

  private searchingResponse(entry: SearchingQueueEntry) {
    return {
      status: entry.status,
      queueId: entry.queueId,
      joinedAt: entry.joinedAt.toISOString(),
      expiresAt: entry.expiresAt.toISOString(),
    };
  }

  private matchedResponse(entry: MatchedQueueEntry) {
    return {
      status: entry.status,
      queueId: entry.queueId,
      sessionId: entry.sessionId,
      opponent: entry.opponent,
    };
  }

  private expire(userId: number, joinedAt: number): void {
    void this.withQueueLock(async () => {
      const entry = this.entriesByUser.get(userId);
      if (entry?.status !== 'searching' || entry.joinedAt.getTime() !== joinedAt) return;
      this.entriesByUser.set(userId, { status: 'timeout', queueId: entry.queueId });
      this.matchGateway.publishMatchmakingTimeout(userId, entry.queueId);
    });
  }

  private restoreSearchingEntry(entry: SearchingQueueEntry): void {
    entry.timeout = setTimeout(
      () => this.expire(entry.user.id, entry.joinedAt.getTime()),
      Math.max(0, entry.expiresAt.getTime() - Date.now()),
    );
    this.entriesByUser.set(entry.user.id, entry);
  }

  private withQueueLock<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.operation.then(operation);
    this.operation = result.then(() => undefined, () => undefined);
    return result;
  }

  @Interval(MATCHMAKING_POLL_MS)
  private async matchWaitingPlayers(): Promise<void> {
    if (this.isSweeping) return;
    this.isSweeping = true;

    try {
      await this.withQueueLock(() => this.sweepWaitingQueue());
    } finally {
      this.isSweeping = false;
    }
  }

  private async sweepWaitingQueue(): Promise<void> {
    const now = new Date();
    const waiting = this.getWaitingEntries(now);
    const pairedIds = new Set<number>();

    for (let i = 0; i < waiting.length; i++) {
      const first = waiting[i];
      if (pairedIds.has(first.user.id)) continue;

      const second = waiting
        .slice(i + 1)
        .find((c) => !pairedIds.has(c.user.id) && this.ratingsAreCompatible(first, c, now));
      if (!second) continue;

      pairedIds.add(first.user.id);
      pairedIds.add(second.user.id);

      try {
        await this.pairEntries(first, second);
      } catch (error) {
        // Background jobs bypass CatchEverythingFilter, so log locally.
        // pairEntries() already restored both players' search entries.
        this.logger.warn(
          `Quick Race sweep failed for users ${first.user.id} & ${second.user.id}: ${error instanceof Error ? error.message : String(error)
          }`,
        );
        break;
      }
    }
  }

  private getWaitingEntries(now: Date): SearchingQueueEntry[] {
    return [...this.entriesByUser.values()]
      .filter((entry): entry is SearchingQueueEntry => entry.status === 'searching')
      .filter((entry) => entry.expiresAt.getTime() > now.getTime())
      .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime());
  }

  private async pairEntries(
    first: SearchingQueueEntry,
    second: SearchingQueueEntry,
  ): Promise<MatchedQueueEntry> {
    clearTimeout(first.timeout);
    clearTimeout(second.timeout);

    let match: { id: number };
    try {
      match = await this.createRoomlessMatch(first.user.id, second.user.id);
    } catch (error) {
      this.restoreSearchingEntry(first);
      this.restoreSearchingEntry(second);
      throw error;
    }

    const firstMatched: MatchedQueueEntry = {
      status: 'matched',
      queueId: first.queueId,
      sessionId: match.id,
      opponent: second.user,
    };
    const secondMatched: MatchedQueueEntry = {
      status: 'matched',
      queueId: second.queueId,
      sessionId: match.id,
      opponent: first.user,
    };

    this.entriesByUser.set(first.user.id, firstMatched);
    this.entriesByUser.set(second.user.id, secondMatched);

    this.matchGateway.publishMatchFound(
      [
        { userId: first.user.id, queueId: firstMatched.queueId, opponent: firstMatched.opponent },
        { userId: second.user.id, queueId: secondMatched.queueId, opponent: secondMatched.opponent },
      ],
      match.id,
    );
    await this.matchGateway.publishMatchStarting(null, match.id, [first.user.id, second.user.id]);

    return firstMatched;
  }
}
