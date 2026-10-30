import {
  Body,
  Controller,
  Post,
  Delete,
  Param,
  ParseIntPipe,
  Inject,
  UseGuards,
  HttpCode,
  Header,
} from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { AdminSigninDto } from './dto/admin-signin.dto.js';
import { AdminRefreshDto } from './dto/admin-refresh.dto.js';
import { AdminJwtGuard } from './admin-jwt.guard.js';
import { AdminAuthorizationGuard } from './admin-authorization.guard.js';
import { AdminPublic } from './admin-public.decorator.js';

@Controller('admin')
@UseGuards(AdminJwtGuard, AdminAuthorizationGuard)
export class AdminController {
  constructor(
    @Inject(AdminService) private readonly adminService: AdminService,
  ) {}

  @AdminPublic()
  @Post('signin')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  signin(@Body() dto: AdminSigninDto) {
    return this.adminService.signin(dto);
  }

  @AdminPublic()
  @Post('refresh')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  refresh(@Body() dto: AdminRefreshDto) {
    return this.adminService.refresh(dto.refreshToken);
  }

  @Delete('deleteuser/:id')
  deleteUser(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteUser(id);
  }
}
