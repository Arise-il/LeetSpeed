import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { vi } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { TokenService } from '../src/auth/token.service.js';
import { AuthGuard } from '../src/auth/auth.guard.js';
import { CatchEverythingFilter } from '../src/common/filters/global-exception.filter.js';
import { FriendsController } from '../src/friends/friends.controller.js';
import { FriendsService } from '../src/friends/friends.service.js';

describe('Friends endpoints (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  const friendsService = {
    listFriends: vi.fn(),
    listRequests: vi.fn(),
    sendRequest: vi.fn(),
    acceptRequest: vi.fn(),
    declineRequest: vi.fn(),
    removeFriend: vi.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: process.env.JWT_ACCESS_SECRET,
          signOptions: { algorithm: 'HS256', expiresIn: '5m' },
        }),
      ],
      controllers: [FriendsController],
      providers: [
        AuthGuard,
        TokenService,
        {
          provide: PrismaService,
          useValue: {
            user: {
              findUnique: async ({ where: { id } }: { where: { id: number } }) => ({
                id, status: 'ACTIVE', role: 'PLAYER',
              }),
            },
          },
        },
        { provide: FriendsService, useValue: friendsService },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new CatchEverythingFilter());
    await app.init();
    jwtService = moduleFixture.get(JwtService);
  });

  beforeEach(() => vi.clearAllMocks());

  afterAll(async () => app?.close());

  async function token(sub = 7) {
    return jwtService.signAsync({ sub, type: 'access', elor: 'R' });
  }

  it('requires authentication and lists friends with the shared pagination shape', async () => {
    await request(app.getHttpServer()).get('/api/friends').expect(401);
    const accessToken = await token();
    friendsService.listFriends.mockResolvedValue({
      items: [{ userId: 2, username: 'friend', eloRating: 1100, avatarUrl: null, isOnline: true }],
      page: 1,
      limit: 5,
      total: 1,
    });

    await request(app.getHttpServer())
      .get('/api/friends?page=1&limit=5')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect({
        items: [{ userId: 2, username: 'friend', eloRating: 1100, avatarUrl: null, isOnline: true }],
        page: 1,
        limit: 5,
        total: 1,
      });
    expect(friendsService.listFriends).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ page: 1, limit: 5 }),
    );
  });

  it('defaults request listing direction to incoming and accepts outgoing explicitly', async () => {
    const accessToken = await token();
    friendsService.listRequests.mockResolvedValue({ items: [], page: 1, limit: 2, total: 0 });

    await request(app.getHttpServer())
      .get('/api/friends/requests?page=1&limit=2')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(friendsService.listRequests).toHaveBeenLastCalledWith(
      7,
      expect.objectContaining({ direction: 'incoming', page: 1, limit: 2 }),
    );

    await request(app.getHttpServer())
      .get('/api/friends/requests?direction=outgoing')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(friendsService.listRequests).toHaveBeenLastCalledWith(
      7,
      expect.objectContaining({ direction: 'outgoing' }),
    );
  });

  it('takes the sender identity from the token and validates the frontend DTO field', async () => {
    const accessToken = await token(3);
    friendsService.sendRequest.mockResolvedValue({
      requestId: 22,
      senderUserId: 3,
      receiverUserId: 12,
      status: 'pending',
      createdAt: '2026-11-21T12:00:00.000Z',
    });

    await request(app.getHttpServer())
      .post('/api/friends/requests')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ receiverUserId: 12 })
      .expect(201);
    expect(friendsService.sendRequest).toHaveBeenCalledWith(3, 12);

    await request(app.getHttpServer())
      .post('/api/friends/requests')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ receiverUserId: 12, senderUserId: 999 })
      .expect(400);
  });

  it('accepts and declines numeric request IDs', async () => {
    const accessToken = await token();
    friendsService.acceptRequest.mockResolvedValue({
      requestId: 22,
      status: 'accepted',
      friendUserId: 3,
    });
    friendsService.declineRequest.mockResolvedValue({ requestId: 23, status: 'declined' });

    await request(app.getHttpServer())
      .post('/api/friends/requests/22/accept')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(friendsService.acceptRequest).toHaveBeenCalledWith(7, 22);

    await request(app.getHttpServer())
      .post('/api/friends/requests/not-a-number/decline')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/friends/requests/23/decline')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect(friendsService.declineRequest).toHaveBeenCalledWith(7, 23);
  });

  it('removes a friend with 204 and documents every route in Swagger', async () => {
    const accessToken = await token();
    friendsService.removeFriend.mockResolvedValue(undefined);

    await request(app.getHttpServer())
      .delete('/api/friends/12')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(204);
    expect(friendsService.removeFriend).toHaveBeenCalledWith(7, 12);

    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('Friends').setVersion('1').addBearerAuth().build(),
    );
    expect(document.paths['/api/friends']?.get).toBeDefined();
    expect(document.paths['/api/friends/requests']?.get).toBeDefined();
    expect(document.paths['/api/friends/requests']?.post).toBeDefined();
    expect(document.paths['/api/friends/requests/{requestId}/accept']?.post).toBeDefined();
    expect(document.paths['/api/friends/requests/{requestId}/decline']?.post).toBeDefined();
    expect(document.paths['/api/friends/{userId}']?.delete).toBeDefined();
  });
});
