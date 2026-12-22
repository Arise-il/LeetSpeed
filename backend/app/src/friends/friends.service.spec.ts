import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppException } from '../common/app.exception.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { SocketGateway } from '../socket/socket.gateway.js';
import { FriendsService } from './friends.service.js';
import { toRelationshipState } from './mappers/friend.mapper.js';

describe('FriendsService', () => {
  let service: FriendsService;

  const prisma = {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    notification: { deleteMany: vi.fn() },
    friendship: {
      findUnique: vi.fn(),
      findUniqueOrThrow: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
      deleteMany: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  const notifications = { createFriendRequestNotification: vi.fn() };
  const socket = {
    emitNotificationUpdated: vi.fn(),
    getOnlineUserIds: vi.fn().mockResolvedValue(new Set([9])),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    prisma.$transaction.mockImplementation((operation: unknown) => {
      if (Array.isArray(operation)) return Promise.all(operation);
      return (operation as (tx: typeof prisma) => unknown)(prisma);
    });
    prisma.user.findMany.mockResolvedValue([]);
    prisma.user.count.mockResolvedValue(0);
    prisma.friendship.findMany.mockResolvedValue([]);
    prisma.friendship.count.mockResolvedValue(0);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FriendsService,
        { provide: NotificationsService, useValue: notifications },
        { provide: SocketGateway, useValue: socket },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get(FriendsService);
  });

  describe('sendRequest', () => {
    it('creates a request with canonical pair IDs and uses token identity as sender', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 9,
        role: 'PLAYER',
        status: 'ACTIVE',
      });
      prisma.friendship.findUnique.mockResolvedValue(null);
      prisma.friendship.create.mockResolvedValue({
        id: 31,
        requesterId: 4,
        addresseeId: 9,
        createdAt: new Date('2026-11-20T10:00:00.000Z'),
        requester: { id: 4, username: 'sender', eloRating: 1200 },
      });

      const result = await service.sendRequest(4, 9);

      expect(notifications.createFriendRequestNotification).toHaveBeenCalledWith(4, 9, 31, prisma);
      expect(socket.emitNotificationUpdated).toHaveBeenCalledWith(9);
      expect(prisma.friendship.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            requesterId: 4,
            addresseeId: 9,
            pairLowId: 4,
            pairHighId: 9,
          },
        }),
      );
      expect(result).toMatchObject({
        requestId: 31,
        senderUserId: 4,
        receiverUserId: 9,
        status: 'pending',
      });
    });

    it('rejects self requests', async () => {
      await expect(service.sendRequest(4, 4)).rejects.toMatchObject({
        response: { error: { code: 'SELF_FRIEND_REQUEST' } },
      });
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('rejects an unavailable receiver', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.sendRequest(4, 9)).rejects.toBeInstanceOf(AppException);
      expect(prisma.friendship.create).not.toHaveBeenCalled();
    });

    it('rejects existing accepted and pending relationships', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 9, role: 'PLAYER', status: 'ACTIVE' });
      prisma.friendship.findUnique.mockResolvedValue({
        id: 31,
        requesterId: 4,
        addresseeId: 9,
        status: 'ACCEPTED',
      });
      await expect(service.sendRequest(4, 9)).rejects.toMatchObject({
        response: { error: { code: 'ALREADY_FRIENDS' } },
      });

      prisma.friendship.findUnique.mockResolvedValue({
        id: 31,
        requesterId: 9,
        addresseeId: 4,
        status: 'PENDING',
      });
      await expect(service.sendRequest(4, 9)).rejects.toMatchObject({
        response: { error: { code: 'INCOMING_REQUEST_EXISTS' } },
      });

      prisma.friendship.findUnique.mockResolvedValue({
        id: 31,
        requesterId: 4,
        addresseeId: 9,
        status: 'PENDING',
      });
      await expect(service.sendRequest(4, 9)).rejects.toMatchObject({
        response: { error: { code: 'REQUEST_ALREADY_EXISTS' } },
      });
    });

    it('does not allow requests to blocked relationships or inactive players', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 9, role: 'PLAYER', status: 'ACTIVE' });
      prisma.friendship.findUnique.mockResolvedValue({
        id: 31,
        requesterId: 4,
        addresseeId: 9,
        status: 'BLOCKED',
      });
      await expect(service.sendRequest(4, 9)).rejects.toMatchObject({
        response: { error: { code: 'FORBIDDEN' } },
      });

      prisma.user.findUnique.mockResolvedValue({ id: 9, role: 'PLAYER', status: 'SUSPENDED' });
      await expect(service.sendRequest(4, 9)).rejects.toMatchObject({
        response: { error: { code: 'NOT_FOUND' } },
      });
    });

    it.each(['DECLINED', 'CANCELLED'])('reopens a %s pair in the new request direction', async (status) => {
      prisma.user.findUnique.mockResolvedValue({ id: 4, role: 'PLAYER', status: 'ACTIVE' });
      prisma.friendship.findUnique.mockResolvedValue({
        id: 31,
        requesterId: 4,
        addresseeId: 9,
        status,
      });
      prisma.friendship.updateMany.mockResolvedValue({ count: 1 });
      prisma.friendship.findUniqueOrThrow.mockResolvedValue({
        id: 31,
        requesterId: 9,
        addresseeId: 4,
        createdAt: new Date(),
      });

      const result = await service.sendRequest(9, 4);

      expect(prisma.friendship.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 31, status: { in: ['DECLINED', 'CANCELLED'] } },
          data: {
            requesterId: 9,
            addresseeId: 4,
            status: 'PENDING',
            createdAt: expect.any(Date),
            respondedAt: null,
          },
        }),
      );
      expect(result.status).toBe('pending');
    });
  });

  it('lists incoming requests newest first and maps sender rating', async () => {
    prisma.friendship.findMany.mockResolvedValue([
      {
        id: 31,
        requesterId: 9,
        addresseeId: 4,
        createdAt: new Date('2026-11-20T10:00:00.000Z'),
        requester: { id: 9, username: 'sender', eloRating: 1200 },
        addressee: { id: 4, username: 'me', eloRating: 1000 },
      },
    ]);
    prisma.friendship.count.mockResolvedValue(1);

    const result = await service.listRequests(4, {
      direction: 'incoming',
      page: 1,
      limit: 2,
    });

    expect(prisma.friendship.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'PENDING', addresseeId: 4 },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(result).toMatchObject({
      items: [{ requestId: 31, sender: { userId: 9, username: 'sender', eloRating: 1200 } }],
      page: 1,
      limit: 2,
      total: 1,
    });
  });

  it('returns empty data and preserves metadata for an out-of-range request page', async () => {
    prisma.friendship.findMany.mockResolvedValue([]);
    prisma.friendship.count.mockResolvedValue(3);

    await expect(
      service.listRequests(4, { direction: 'incoming', page: 3, limit: 2 }),
    ).resolves.toEqual({ items: [], page: 3, limit: 2, total: 3 });
  });

  it('returns zero metadata for an empty incoming request collection', async () => {
    prisma.friendship.findMany.mockResolvedValue([]);
    prisma.friendship.count.mockResolvedValue(0);

    await expect(
      service.listRequests(4, { direction: 'incoming', page: 1, limit: 2 }),
    ).resolves.toEqual({ items: [], page: 1, limit: 2, total: 0 });
  });

  it('applies page offsets and scopes incoming requests to the token user', async () => {
    prisma.friendship.findMany.mockResolvedValue([
      {
        id: 33,
        requesterId: 9,
        addresseeId: 4,
        createdAt: new Date('2026-11-20T10:00:00.000Z'),
        requester: { id: 9, username: 'sender', eloRating: 1200 },
        addressee: { id: 4, username: 'me', eloRating: 1000 },
      },
    ]);
    prisma.friendship.count.mockResolvedValue(5);

    const result = await service.listRequests(4, {
      direction: 'incoming',
      page: 2,
      limit: 2,
    });

    expect(prisma.friendship.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'PENDING', addresseeId: 4 },
        skip: 2,
        take: 2,
      }),
    );
    expect(result).toMatchObject({ page: 2, limit: 2, total: 5 });
  });

  it('lists outgoing requests with the receiver summary', async () => {
    prisma.friendship.findMany.mockResolvedValue([
      {
        id: 31,
        requesterId: 4,
        addresseeId: 9,
        createdAt: new Date('2026-11-20T10:00:00.000Z'),
        requester: { id: 4, username: 'me', eloRating: 1000 },
        addressee: { id: 9, username: 'receiver', eloRating: 1200 },
      },
    ]);

    const result = await service.listRequests(4, {
      direction: 'outgoing',
      page: 1,
      limit: 20,
    });

    expect(prisma.friendship.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: 'PENDING', requesterId: 4 } }),
    );
    expect(result.items[0]).toMatchObject({
      requestId: 31,
      receiver: { userId: 9, username: 'receiver', eloRating: 1200 },
    });
  });

  it('lists friends through both typed Prisma relations and includes live presence', async () => {
    prisma.user.findMany
      .mockResolvedValueOnce([{ id: 9, username: 'friend', eloRating: 1220 }])
      .mockResolvedValueOnce([{ id: 4, username: 'caller', eloRating: 1180 }]);
    prisma.user.count.mockResolvedValue(1);

    const result = await service.listFriends(4, { page: 1, limit: 5 });
    const reverseResult = await service.listFriends(9, { page: 1, limit: 5 });

    expect(prisma.user.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          OR: [
            { requestedFriends: { some: { addresseeId: 4, status: 'ACCEPTED' } } },
            { receivedFriends: { some: { requesterId: 4, status: 'ACCEPTED' } } },
          ],
        },
        select: { id: true, username: true, eloRating: true, avatarUrl: true },
        orderBy: { username: 'asc' },
      }),
    );
    expect(prisma.user.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          OR: [
            { requestedFriends: { some: { addresseeId: 9, status: 'ACCEPTED' } } },
            { receivedFriends: { some: { requesterId: 9, status: 'ACCEPTED' } } },
          ],
        },
      }),
    );
    expect(prisma.user.count).toHaveBeenCalledWith({
      where: {
        OR: [
          { requestedFriends: { some: { addresseeId: 4, status: 'ACCEPTED' } } },
          { receivedFriends: { some: { requesterId: 4, status: 'ACCEPTED' } } },
        ],
      },
    });
    expect(result).toEqual({
      items: [{ userId: 9, username: 'friend', eloRating: 1220, avatarUrl: null, isOnline: true }],
      page: 1,
      limit: 5,
      total: 1,
    });
    expect(reverseResult.items).toEqual([
      { userId: 4, username: 'caller', eloRating: 1180, avatarUrl: null, isOnline: false },
    ]);
  });

  it('searches active players, excludes the caller, and returns relationship state', async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: 9, username: 'Alice', eloRating: 1200 },
      { id: 10, username: 'Alina', eloRating: 1100 },
    ]);
    prisma.user.count.mockResolvedValue(2);
    prisma.friendship.findMany.mockResolvedValue([
      { id: 31, requesterId: 4, addresseeId: 9, status: 'PENDING' },
    ]);

    const result = await service.searchPlayers(4, {
      username: 'ali',
      page: 1,
      limit: 10,
    });

    expect(prisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { not: 4 },
          role: 'PLAYER',
          status: 'ACTIVE',
          username: { contains: 'ali', mode: 'insensitive' },
        }),
        select: { id: true, username: true, eloRating: true, avatarUrl: true },
      }),
    );
    expect(result).toEqual({
      items: [
        { userId: 9, username: 'Alice', eloRating: 1200, avatarUrl: null, relationship: 'outgoing_pending', requestId: 31 },
        { userId: 10, username: 'Alina', eloRating: 1100, avatarUrl: null, relationship: 'none' },
      ],
      page: 1,
      limit: 10,
      total: 2,
    });
  });

  it('rejects search terms shorter than two characters', async () => {
    await expect(
      service.searchPlayers(4, { username: 'a', page: 1, limit: 10 }),
    ).rejects.toMatchObject({
      response: { error: { code: 'VALIDATION_ERROR' } },
    });
    expect(prisma.user.findMany).not.toHaveBeenCalled();
  });

  it('accepts only a pending request addressed to the caller', async () => {
    prisma.friendship.findUnique.mockResolvedValue({
      id: 31,
      requesterId: 9,
      addresseeId: 4,
      status: 'PENDING',
    });
    prisma.friendship.updateMany.mockResolvedValue({ count: 1 });

    await expect(service.acceptRequest(4, 31)).resolves.toEqual({
      requestId: 31,
      status: 'accepted',
      friendUserId: 9,
    });
    expect(prisma.friendship.updateMany).toHaveBeenCalledWith({
      where: { id: 31, addresseeId: 4, status: 'PENDING' },
      data: expect.objectContaining({ status: 'ACCEPTED', respondedAt: expect.any(Date) }),
    });
  });

  it('returns not-found and conflict for missing or resolved requests', async () => {
    prisma.friendship.findUnique.mockResolvedValue(null);
    await expect(service.acceptRequest(4, 31)).rejects.toMatchObject({
      response: { error: { code: 'NOT_FOUND' } },
    });

    prisma.friendship.findUnique.mockResolvedValue({
      id: 31,
      requesterId: 9,
      addresseeId: 4,
      status: 'DECLINED',
    });
    await expect(service.acceptRequest(4, 31)).rejects.toMatchObject({
      response: { error: { code: 'REQUEST_ALREADY_RESOLVED' } },
    });

    prisma.friendship.findUnique.mockResolvedValue({
      id: 31,
      requesterId: 9,
      addresseeId: 4,
      status: 'PENDING',
    });
    prisma.friendship.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.acceptRequest(4, 31)).rejects.toMatchObject({
      response: { error: { code: 'REQUEST_ALREADY_RESOLVED' } },
    });
  });

  it('declines requests and rejects a request not addressed to the caller', async () => {
    prisma.friendship.findUnique.mockResolvedValue({
      id: 31,
      requesterId: 9,
      addresseeId: 4,
      status: 'PENDING',
    });
    prisma.friendship.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.declineRequest(4, 31)).resolves.toEqual({
      requestId: 31,
      status: 'declined',
    });

    prisma.friendship.findUnique.mockResolvedValue({
      id: 31,
      requesterId: 9,
      addresseeId: 8,
      status: 'PENDING',
    });
    await expect(service.acceptRequest(4, 31)).rejects.toMatchObject({
      response: { error: { code: 'FORBIDDEN' } },
    });
    await expect(service.declineRequest(4, 31)).rejects.toMatchObject({
      response: { error: { code: 'FORBIDDEN' } },
    });
  });

  it('removes an accepted pair symmetrically and rejects self-removal', async () => {
    prisma.friendship.deleteMany.mockResolvedValue({ count: 1 });
    await expect(service.removeFriend(9, 4)).resolves.toBeUndefined();
    expect(prisma.friendship.deleteMany).toHaveBeenCalledWith({
      where: { pairLowId: 4, pairHighId: 9, status: 'ACCEPTED' },
    });

    await expect(service.removeFriend(4, 4)).rejects.toBeInstanceOf(AppException);

    prisma.friendship.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.removeFriend(4, 9)).rejects.toMatchObject({
      response: { error: { code: 'NOT_FOUND' } },
    });
  });
});

describe('friend response mapper', () => {
  it('maps all relationship states to lowercase frontend values', () => {
    expect(
      toRelationshipState(4, 9, [
        { requesterId: 9, addresseeId: 4, status: 'ACCEPTED' },
      ]),
    ).toBe('friends');
    expect(
      toRelationshipState(4, 9, [
        { requesterId: 9, addresseeId: 4, status: 'PENDING' },
      ]),
    ).toBe('incoming_pending');
    expect(
      toRelationshipState(4, 9, [
        { requesterId: 4, addresseeId: 9, status: 'DECLINED' },
      ]),
    ).toBe('none');
    expect(toRelationshipState(4, 9, [])).toBe('none');
  });
});
