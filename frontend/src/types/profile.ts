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
  displayName: string;
  username: string;
  avatarUrl: string | null;
  country: {
    name: string;
    code: string;
  };
  joinedAt: string;
  globalRank: number;
  stats: {
    bestWpm: number;
    averageWpm: number;
    accuracy: number;
    racesWon: number;
    totalRaces: number;
  };
  recentGames: GameResult[];
}


export type ProfileUpdate = Pick<PlayerProfile, "displayName" | "avatarUrl">;
