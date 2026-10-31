import { Controller, Get, UseGuards } from '@nestjs/common';
import { AppService } from './app.service.js';
import { UserOrAdminGuard } from './auth/user-or-admin.guard.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @UseGuards(UserOrAdminGuard)
  @Get('users')
  getUsers() {
    return this.appService.getUsers();
  }
}
