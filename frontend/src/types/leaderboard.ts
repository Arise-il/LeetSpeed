export type Mode = "15s" | "30s" | "60s";
export interface LeaderboardPlayer {
  id: number;
  rank: number;
  name: string;
  wpm: number;
  accuracy: number;
}
export interface Leaderboard {
  mode: Mode;
  players: LeaderboardPlayer[];
}
