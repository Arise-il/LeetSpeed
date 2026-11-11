import { Controller, Get } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { ApiOperation } from '@nestjs/swagger';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }
}
