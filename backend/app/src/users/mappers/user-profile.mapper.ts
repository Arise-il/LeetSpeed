import { AccountStatus, UserRole } from '../../generated/prisma/client.js';

export interface UserStats {
  matchesPlayed: number;
  wins: number;
  losses: number;
}

export interface PublicProfile {
  id: number;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
  stats: UserStats;
}

export interface OwnProfile extends PublicProfile {
  email: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: Date;
}

type UserProfileData = {
  id: number;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
  email: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: Date;
};

export function toPublicProfile(
  user: UserProfileData,
  stats: UserStats,
): PublicProfile {
  return {
    id: user.id,
    username: user.username,
    avatarUrl: user.avatarUrl,
    eloRating: user.eloRating,
    stats,
  };
}

export function toOwnProfile(
  user: UserProfileData,
  stats: UserStats,
): OwnProfile {
  return {
    ...toPublicProfile(user, stats),
    email: user.email,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt,
  };
}
