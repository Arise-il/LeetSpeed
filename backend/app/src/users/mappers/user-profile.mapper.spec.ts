import { describe, expect, it } from 'vitest';
import { AccountStatus, UserRole } from '../../generated/prisma/client.js';
import {
  toOwnProfile,
  toPublicProfile,
} from './user-profile.mapper.js';

const user = {
  id: 1,
  username: 'player1',
  email: 'player1@example.test',
  passwordHash: 'secret-password-hash',
  refreshTokenHash: 'secret-refresh-hash',
  avatarUrl: null,
  role: 'PLAYER' as UserRole,
  status: 'ACTIVE' as AccountStatus,
  eloRating: 1200,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

const stats = {
  matchesPlayed: 10,
  wins: 7,
  losses: 3,
};

describe('User profile mappers', () => {
  it('returns only public profile fields', () => {
    const result = toPublicProfile(user, stats);

    expect(result).toEqual({
      id: 1,
      username: 'player1',
      avatarUrl: null,
      eloRating: 1200,
      stats,
    });

    expect(result).not.toHaveProperty('email');
    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('refreshTokenHash');
  });

  it('returns owner profile fields', () => {
    const result = toOwnProfile(user, stats);

    expect(result).toEqual({
      id: 1,
      username: 'player1',
      avatarUrl: null,
      eloRating: 1200,
      stats,
      email: 'player1@example.test',
      role: 'PLAYER',
      status: 'ACTIVE',
      createdAt: user.createdAt,
    });

    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('refreshTokenHash');
  });
});
