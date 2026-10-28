import { Body, Controller, Post } from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { AdminSigninDto } from './dto/admin-signin.dto.js';

@Controller('admin')
export class AdminController {
    constructor(
        private readonly adminService: AdminService,
    ) {}

    @Post('signin')
    signin(@Body() dto: AdminSigninDto) {
        return this.adminService.signin(dto);
    }
}