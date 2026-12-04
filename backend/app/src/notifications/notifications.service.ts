import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class NotificationsService {
    constructor(
        private readonly prisma: PrismaService,
    ) { }

    async getNotifications(userId: number) {
        const notifications = await this.prisma.notification.findMany({
            where: {
                recipientId: userId,
            },
            orderBy: {
                createdAt: 'desc',
            },
            select: {
                id: true,
                type: true,
                senderId: true,
                referenceId: true,
                roomId: true,
                status: true,
                isRead: true,
                sender: {
                    select: {
                        username: true,
                    },
                },
            },
        });

        const items = notifications.map(({ sender, ...notification }) => ({
            ...notification,
            senderUsername: sender.username,
        }));

        const unreadCount = notifications.filter(
            notification => !notification.isRead,
        ).length;

        return {
            items,
            unreadCount,
        };
    }

    async markAsRead(userId: number, notificationId: number) {
        const notification = await this.prisma.notification.update({
            where: {
                id: notificationId,
                recipientId: userId,
            },
            data: {
                isRead: true,
            },
            select: {
                id: true,
                isRead: true,
            },
        });

        return notification;
    }

    async createFriendRequestNotification(
        senderId: number,
        recipientId: number,
        friendshipId: number,
        tx: Prisma.TransactionClient,
    ) {
        return tx.notification.create({
            data: {
                senderId,
                recipientId,
                type: 'FRIEND_REQUEST',
                referenceId: friendshipId,
            },
        });
    }

    async createRoomInviteNotification(
        senderId: number,
        recipientId: number,
        roomId: number,
        tx: Prisma.TransactionClient,
    ) {
        return tx.notification.create({
            data: {
                senderId,
                recipientId,
                roomId,
                type: 'ROOM_INVITE',
                status: 'PENDING',
            },
        });
    }
}