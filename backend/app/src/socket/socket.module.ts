import { Module } from '@nestjs/common';
import { SocketGateway } from './socket.gateway.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
    imports: [AuthModule],
    providers: [SocketGateway],
    exports: [SocketGateway],
})
export class SocketModule {}