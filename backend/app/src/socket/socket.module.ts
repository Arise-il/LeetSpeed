import { Module } from '@nestjs/common';
import { SocketGateway } from './socket.gateway.js';
import { AuthModule } from '../auth/auth.module.js';
import { MatchGateway } from './match.gateway.js';

@Module({
  imports: [AuthModule],
  providers: [SocketGateway, MatchGateway],
  exports: [MatchGateway, SocketGateway],
})
export class SocketModule {}
