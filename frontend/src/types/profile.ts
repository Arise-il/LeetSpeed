export type GameMode = "15s" | "30s" | "60s";
export type Difficulty = "easy" | "medium" | "hard";

export interface GameResult {
  id: number;
  playedAt: string;
  mode: GameMode;
  difficulty: Difficulty;
  numbers: boolean;
  punctuation: boolean;
  wpm: number;
  accuracy: number;
}

export interface PlayerProfile {
  id: number;
  username: string;
  avatarUrl: string | null;
  country?: { name: string } | null;
  createdAt?: string | null;
  globalRank?: number | null;
  stats?: {
    bestWpm?: number | null;
    averageWpm?: number | null;
    accuracy?: number | null;
    wins?: number | null;
    matchesPlayed?: number | null;
  } | null;
  recentGames?: GameResult[] | null;
}


export type ProfileUpdate = Pick<PlayerProfile, "username">;
