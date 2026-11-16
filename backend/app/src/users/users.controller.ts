import { Body, Controller, Get, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthenticatedRequest } from '../auth/types.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { AdminGuard } from '../auth/admin.guard.js';

@UseGuards(AuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  @UseGuards(AdminGuard)
  @Get()
  all() {
    return this.usersService.findAll();
  }

  @Get('me')
  me(@Req() req: AuthenticatedRequest) {
    return this.usersService.getOwnProfile(req.user.id);
  }

  @Patch('me')
  updateMe(@Req() req: AuthenticatedRequest, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateCallerUsername(req.user.id, dto.username);
  }

  @Get(':id')
  publicProfile(@Param() id: number) {
    return this.usersService.findPublicProfileById(id);
  }

  //@Post('me/avatar')
}
