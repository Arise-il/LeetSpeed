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

@WebSocketGateway()
export class MatchGateway {
  @WebSocketServer()
  server: Server;
  private readonly logger = new Logger(MatchGateway.name);

  publishMatchStarting(roomId: number, matchId: number, participantIds: number[]): void {
    if (!this.server) {
      this.logger.warn('Cannot publish match:starting before the socket server is ready');
      return;
    }

    const payload = { roomId, matchId };
    for (const participantId of participantIds) {
      this.server.to(`user:${participantId}`).emit('match:starting', payload);
    }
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
