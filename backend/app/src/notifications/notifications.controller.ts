import {
    Controller,
    UseGuards,
    Get,
    Req,
    Header,
    Patch,
    Param,
    ParseIntPipe,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import type { AuthenticatedRequest } from '../auth/types.js';

@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationsController {
    constructor(
        private readonly notificationsService: NotificationsService,
    ) { }

    @Get()
    @Header('Cache-Control', 'no-store')
    async getNotifications(@Req() req: AuthenticatedRequest) {
        return await this.notificationsService.getNotifications(
            req.user.id,
        );
    }

    @Patch(':id/read')
    async markAsRead(
        @Param('id', ParseIntPipe) notificationId: number,
        @Req() req: AuthenticatedRequest,
    ) {
        return await this.notificationsService.markAsRead(
            req.user.id,
            notificationId,
        );
    }
}