import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { AuthenticatedUser } from '../auth/types.js';
import { MatchesSessionService } from '../matches/matches-session.service.js';

@WebSocketGateway()
export class MatchGateway {
  constructor(private readonly service: MatchesSessionService) { }

  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(MatchGateway.name);

  publishMatchFound(
    players: { userId: number; queueId: string; opponent: QuickRaceOpponent }[],
    sessionId: number,
  ): void {
    if (!this.server) {
      this.logger.warn('Cannot publish match:found before the socket server is ready');
      return;
    }

    for (const player of players) {
      this.server.to(`user:${player.userId}`).emit('match:found', {
        queueId: player.queueId,
        sessionId,
        opponent: player.opponent,
      });
    }
  }

  publishMatchmakingTimeout(userId: number, queueId: string): void {
    if (!this.server) return;
    this.server.to(`user:${userId}`).emit('matchmaking:timeout', {
      queueId,
      reason: 'NO_OPPONENT_FOUND',
    });
  }

  async publishMatchStarting(roomId: number | null, matchId: number, participantIds: number[]): Promise<void> {
    await this.service.scheduleRaceStart(roomId, matchId);

    if (!this.server) {
      this.logger.warn('Cannot publish match:starting before the socket server is ready');
      return;
    }

    const payload = { sessionId: matchId };
    for (const participantId of participantIds) {
      this.server.to(`user:${participantId}`).emit('match:starting', payload);
    }
  }

  @SubscribeMessage('race:started')
  async handleRaceStarted(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: unknown,
  ): Promise<void> {
    const user = client.data?.user as AuthenticatedUser | undefined;
    if (!user || !Number.isInteger(user.id) || user.id <= 0) {
      client.emit('room:error', {
        code: 'UNAUTHENTICATED',
        message: 'Authentication is required.',
      });
      return;
    }

    if (!isRecord(data) || !isPositiveInteger(data.sessionId)) {
      client.emit('race:error', {
        code: 'INVALID_SESSION',
        message: 'A valid match session is required.',
      });
      return;
    }

    const markedStarted = await this.service.markPlayerStarted(data.sessionId, user.id);
    if (!markedStarted) {
      client.emit('race:error', {
        code: 'NOT_MATCH_PARTICIPANT',
        message: 'You are not a participant in this match.',
      });
      return;
    }
  }

  @SubscribeMessage('match:sync')
  async handleSyncMatch(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: unknown,
  ) {
    const user = client.data?.user as AuthenticatedUser | undefined;
    if (!user || !Number.isInteger(user.id) || user.id <= 0) {
      client.emit('match:error', {
        code: 'UNAUTHENTICATED',
        message: 'Authentication is required.',
      });
      return;
    }

    if (!isRecord(data) || !isPositiveInteger(data.sessionId)) {
      client.emit('match:error', {
        code: 'INVALID_SESSION',
        message: 'A valid sessionId is required.',
      });
      return;
    }

    const sessionId = data.sessionId;
    const snapshot = await this.service.getMatchSnapshot(sessionId, user.id);
    if (!snapshot) {
      client.emit('match:error', {
        code: 'NOT_MATCH_PARTICIPANT',
        message: 'You are not a participant in this match.',
      });
      return;
    }

    const previousSessionId = client.data.matchSessionId;
    if (typeof previousSessionId === 'number' && previousSessionId !== sessionId) {
      await client.leave(`match:${previousSessionId}`);
    }
    await client.join(`match:${sessionId}`);
    client.data.matchSessionId = sessionId;
    client.emit('match:snapshot', snapshot);
  }

}

type QuickRaceOpponent = {
  id: number;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0;
}
