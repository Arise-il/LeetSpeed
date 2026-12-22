import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { vi } from 'vitest';
import { UsersController } from '../src/users/users.controller.js';
import { UsersService } from '../src/users/users.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { TokenService } from '../src/auth/token.service.js';
import { AuthGuard } from '../src/auth/auth.guard.js';
import { AdminGuard } from '../src/auth/admin.guard.js';
import { CatchEverythingFilter } from '../src/common/filters/global-exception.filter.js';
import { Prisma } from '../src/generated/prisma/client.js';
import { FriendsService } from '../src/friends/friends.service.js';

describe('Users endpoints (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  const usersService = {
    searchUsers: vi.fn(),
    getOwnProfile: vi.fn(),
    updateCallerUsername: vi.fn(),
    findPublicProfileById: vi.fn(),
    uploadOwnAvatar: vi.fn(),
  };
  const friendsService = { searchPlayers: vi.fn() };
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/8ioAAAAASUVORK5CYII=',
    'base64',
  );

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: process.env.JWT_ACCESS_SECRET,
          signOptions: { algorithm: 'HS256', expiresIn: '5m' },
        }),
      ],
      controllers: [UsersController],
      providers: [
        AuthGuard,
        TokenService,
        {
          provide: PrismaService,
          useValue: {
            user: {
              findUnique: async ({ where: { id } }: { where: { id: number } }) => ({
                id, status: 'ACTIVE', role: id === 1 ? 'ADMIN' : 'PLAYER',
              }),
            },
          },
        },
        AdminGuard,
        { provide: UsersService, useValue: usersService },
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

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  async function token(elor: 'R' | 'N', sub = 7) {
    return jwtService.signAsync({ sub, type: 'access', elor });
  }

  it('rejects a stale admin claim when the database role is player', async () => {
    const staleToken = await token('N', 7);
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${staleToken}`)
      .expect(403);
    expect(usersService.searchUsers).not.toHaveBeenCalled();
  });

  it('requires admin access for the paginated user search', async () => {
    const playerToken = await token('R');
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(403);

    const adminToken = await token('N', 1);
    usersService.searchUsers.mockResolvedValue({
      items: [],
      page: 2,
      limit: 5,
      total: 0,
    });

    await request(app.getHttpServer())
      .get('/api/users?page=2&limit=5&search=racer')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200)
      .expect({ items: [], page: 2, limit: 5, total: 0 });

    expect(usersService.searchUsers).toHaveBeenCalledWith({
      page: 2,
      limit: 5,
      search: 'racer',
    });
  });

  it('binds a numeric public profile ID and rejects malformed IDs', async () => {
    const playerToken = await token('R');
    usersService.findPublicProfileById.mockResolvedValue({ id: 42, username: 'racer' });

    await request(app.getHttpServer())
      .get('/api/users/42')
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(200)
      .expect({ id: 42, username: 'racer' });
    expect(usersService.findPublicProfileById).toHaveBeenCalledWith(42);

    const malformed = await request(app.getHttpServer())
      .get('/api/users/not-a-number')
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(400);
    expect(malformed.body.error).toBeDefined();
  });

  it('uses the username query parameter for player search', async () => {
    const playerToken = await token('R', 7);
    friendsService.searchPlayers.mockResolvedValue({
      items: [],
      page: 1,
      limit: 10,
      total: 0,
    });

    await request(app.getHttpServer())
      .get('/api/users/search?username=ali&page=1&limit=10')
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(200)
      .expect({ items: [], page: 1, limit: 10, total: 0 });
    expect(friendsService.searchPlayers).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ username: 'ali', page: 1, limit: 10 }),
    );
  });

  it('reads and updates only the caller profile identified by the token', async () => {
    const playerToken = await token('R', 12);
    usersService.getOwnProfile.mockResolvedValue({ id: 12, username: 'before' });
    usersService.updateCallerUsername.mockResolvedValue({ id: 12, username: 'after' });

    await request(app.getHttpServer())
      .get('/api/users/me')
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(200)
      .expect({ id: 12, username: 'before' });
    expect(usersService.getOwnProfile).toHaveBeenCalledWith(12);

    await request(app.getHttpServer())
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ username: 'after' })
      .expect(200)
      .expect({ id: 12, username: 'after' });
    expect(usersService.updateCallerUsername).toHaveBeenCalledWith(12, 'after');
  });

  it('returns a conflict envelope when the requested username is already taken', async () => {
    const playerToken = await token('R', 12);
    usersService.updateCallerUsername.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await request(app.getHttpServer())
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ username: 'taken-name' })
      .expect(409)
      .expect({
        error: {
          code: 'CONFLICT',
          message: 'A record with this value already exists.',
        },
      });
  });

  it('accepts one avatar in the file field and passes token identity to the service', async () => {
    const playerToken = await token('R', 9);
    usersService.uploadOwnAvatar.mockResolvedValue({ avatarUrl: '/uploads/new.png' });

    await request(app.getHttpServer())
      .post('/api/users/me/avatar')
      .set('Authorization', `Bearer ${playerToken}`)
      .attach('file', png, { filename: 'avatar.png', contentType: 'image/png' })
      .expect(201)
      .expect({ avatarUrl: '/uploads/new.png' });

    expect(usersService.uploadOwnAvatar).toHaveBeenCalledWith(
      9,
      expect.objectContaining({ mimetype: 'image/png' }),
    );
  });

  it('rejects an unsupported avatar MIME type before calling the service', async () => {
    const playerToken = await token('R', 9);
    const response = await request(app.getHttpServer())
      .post('/api/users/me/avatar')
      .set('Authorization', `Bearer ${playerToken}`)
      .attach('file', Buffer.from('plain text'), {
        filename: 'avatar.txt',
        contentType: 'text/plain',
      })
      .expect(400);

    expect(response.body.error).toBeDefined();
    expect(usersService.uploadOwnAvatar).not.toHaveBeenCalled();
  });

  it('rejects a missing avatar file', async () => {
    const playerToken = await token('R', 9);
    const response = await request(app.getHttpServer())
      .post('/api/users/me/avatar')
      .set('Authorization', `Bearer ${playerToken}`)
      .expect(400);

    expect(response.body.error.code).toBe('BAD_REQUEST');
    expect(usersService.uploadOwnAvatar).not.toHaveBeenCalled();
  });

  it('rejects avatar files larger than 2 MB', async () => {
    const playerToken = await token('R', 9);
    const oversized = Buffer.alloc(2 * 1024 * 1024 + 1);
    png.copy(oversized);

    const response = await request(app.getHttpServer())
      .post('/api/users/me/avatar')
      .set('Authorization', `Bearer ${playerToken}`)
      .attach('file', oversized, {
        filename: 'large.png',
        contentType: 'image/png',
      })
      .expect(413);

    expect(response.body.error).toBeDefined();
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(usersService.uploadOwnAvatar).not.toHaveBeenCalled();
  });

  it('documents the user routes in Swagger', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('Users').setVersion('1').addBearerAuth().build(),
    );

    expect(document.paths['/api/users']?.get).toBeDefined();
    expect(document.paths['/api/users/me']?.get).toBeDefined();
    expect(document.paths['/api/users/me']?.patch).toBeDefined();
    expect(document.paths['/api/users/me/avatar']?.post).toBeDefined();
    expect(document.paths['/api/users/{id}']?.get).toBeDefined();
  });
});
