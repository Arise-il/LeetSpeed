import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { AdminGuard } from '../auth/admin.guard.js';
import { FriendsService } from '../friends/friends.service.js';

describe('UsersController', () => {
  let controller: UsersController;

  const usersService = {
    findPublicProfileById: vi.fn(),
    getOwnProfile: vi.fn(),
    updateCallerUsername: vi.fn(),
    searchUsers: vi.fn(),
    uploadOwnAvatar: vi.fn(),
    getMatchHistory: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const moduleBuilder = Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: usersService,
        },
        {
          provide: FriendsService,
          useValue: { searchPlayers: vi.fn() },
        },
      ],
    });
    const module: TestingModule = await moduleBuilder
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: vi.fn().mockReturnValue(true) })
      .overrideGuard(AdminGuard)
      .useValue({ canActivate: vi.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates match history with the user ID and pagination DTO', async () => {
    const expected = { data: [], page: 2, limit: 10, total: 0 };
    usersService.getMatchHistory.mockResolvedValue(expected);

    await expect(
      controller.userMatchHistory(42, { page: 2, limit: 10 }),
    ).resolves.toBe(expected);
    expect(usersService.getMatchHistory).toHaveBeenCalledWith(42, {
      page: 2,
      limit: 10,
    });
  });
});
