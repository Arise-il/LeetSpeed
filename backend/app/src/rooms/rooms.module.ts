import { Module } from '@nestjs/common';
import { RoomsService } from './rooms.service.js';
import { RoomsController } from './rooms.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { SocketModule } from '../socket/socket.module.js';

@Module({
  imports: [AuthModule, SocketModule],
  controllers: [RoomsController],
  providers: [RoomsService],
  exports: [RoomsService],
})
export class RoomsModule {}