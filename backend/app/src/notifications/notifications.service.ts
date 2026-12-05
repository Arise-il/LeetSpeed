import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RoomsService } from '../rooms/rooms.service.js';
import { AppException } from '../common/app.exception.js';
import { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class NotificationsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly roomsService: RoomsService,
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

    async acceptRoomInvite(userId: number, notificationId: number) {
        return this.prisma.$transaction(async (tx) => {
            const notification = await tx.notification.findUnique({
                where: {
                    id: notificationId,
                    recipientId: userId,
                    type: 'ROOM_INVITE',
                },
            });

            if (!notification) {
                throw new AppException(404, 'NOT_FOUND', `Invitation not found.`);
            }

            if (notification.status !== 'PENDING') {
                throw new AppException(409, 'INVITE_ALREADY_RESOLVED', `Invitation is no longer pending.`);
            }

            if (notification.roomId === null) {
                throw new AppException(400, 'INVALID_INVITE', `Invalid room invitation.`);
            }

            const room = await tx.room.findUnique({
                where: { id: notification.roomId },
                select: {
                    id: true,
                    roomCode: true,
                },
            });

            if (!room) {
                throw new AppException(404, 'ROOM_NOT_FOUND', `Room not found.`);
            }

            await this.roomsService.join(
                { roomCode: room.roomCode },
                userId,
                tx,
            );

            const updatedNotification = await tx.notification.update({
                where: {
                    id: notificationId,
                    recipientId: userId,
                    status: 'PENDING',
                },
                data: {
                    status: 'ACCEPTED',
                    isRead: true,
                },
            });

            return {
                notificationId: updatedNotification.id,
                roomId: room.id,
                status: updatedNotification.status,
            };
        }, {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        });
    }

    async declineRoomInvite(userId: number, notificationId: number) {
        const notification = await this.prisma.notification.update({
            where: {
                id: notificationId,
                recipientId: userId,
                type: 'ROOM_INVITE',
                status: 'PENDING',
            },
            data: {
                status: 'DECLINED',
                isRead: true,
            },
            select: {
                id: true,
                roomId: true,
                status: true,
            },
        });

        return {
            notificationId: notification.id,
            roomId: notification.roomId,
            status: notification.status,
        };
    }
}