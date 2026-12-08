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

  async publishMatchStarting(roomId: number, matchId: number, participantIds: number[]): Promise<void> {
    await this.service.scheduleRaceStart(roomId, matchId);

    if (!this.server) {
      this.logger.warn('Cannot publish match:starting before the socket server is ready');
      return;
    }

    const payload = { roomId, matchId };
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

  @SubscribeMessage('room:sync')
  async handleSyncRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: unknown,
  ) {
    const user = client.data?.user as AuthenticatedUser | undefined;
    if (!user || !Number.isInteger(user.id) || user.id <= 0) {
      client.emit('room:error', {
        code: 'UNAUTHENTICATED',
        message: 'Authentication is required.',
      });
      return;
    }

    if (!isRecord(data) || !isPositiveInteger(data.roomId)) {
      client.emit('room:error', {
        code: 'INVALID_ROOM_ID',
        message: 'A valid roomId is required.',
      });
      return;
    }

    const roomId = data.roomId;
    const snapshot = await this.service.getRoomSnapshot(roomId, user.id);
    if (!snapshot) {
      client.emit('room:error', {
        code: 'NOT_ROOM_PARTICIPANT',
        message: 'You are not a participant in this room or match.',
      });
      return;
    }

    const previousRoomId = client.data.matchRoomId;
    if (typeof previousRoomId === 'number' && previousRoomId !== roomId) {
      await client.leave(`room:${previousRoomId}`);
    }
    await client.join(`room:${roomId}`);
    client.data.matchRoomId = roomId;
    client.emit('room:snapshot', snapshot);
  }


  @SubscribeMessage('match:test')
  handleJoinMatch(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { matchId: string },
  ): void {
    const user: AuthenticatedUser = client.data.user;

    client.join(`match:${data.matchId}`);
    this.logger.log(`User ${user.id} test match ${data.matchId}`);
  }

}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveInteger(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) > 0;
}
