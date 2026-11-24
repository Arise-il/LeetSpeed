import { describe, expect, it, vi } from 'vitest';
import { UsersService } from './users.service.js';
import { LeaderboardController } from './leaderboard.controller.js';

describe('LeaderboardController', () => {
  it('delegates leaderboard requests with pagination to UsersService', async () => {
    const expected = { data: [], page: 1, limit: 20, total: 0 };
    const usersService = {
      getLeaderboard: vi.fn().mockResolvedValue(expected),
    } as unknown as UsersService;
    const controller = new LeaderboardController(usersService);

    await expect(controller.leaderboard({ page: 1, limit: 20 })).resolves.toBe(
      expected,
    );
    expect(usersService.getLeaderboard).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
    });
  });
});
