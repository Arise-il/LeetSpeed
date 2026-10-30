import { Controller, Get, UseGuards } from '@nestjs/common';
import { AppService } from './app.service.js';
import { JwtGuard } from './auth/Auth-jwt.guard.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @UseGuards(JwtGuard)
  @Get('users')
  getUsers() {
    return this.appService.getUsers();
  }
}