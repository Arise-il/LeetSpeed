import { forwardRef, Module } from '@nestjs/common';
import { SocketGateway } from './socket.gateway.js';
import { AuthModule } from '../auth/auth.module.js';
import { MatchGateway } from './match.gateway.js';
import { MatchesModule } from '../matches/matches.module.js';

@Module({
  imports: [AuthModule, forwardRef(() => MatchesModule)],
  providers: [SocketGateway, MatchGateway],
  exports: [MatchGateway, SocketGateway],
})
export class SocketModule { }
