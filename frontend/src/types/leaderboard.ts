export interface LeaderboardEntry {
  id: number;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
}

export interface Leaderboard {
  data: LeaderboardEntry[];
  page: number;
  limit: number;
  total: number;
}
