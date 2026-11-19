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

// Most recent game first
export const recentGames: GameResult[] = [
  {
    id: 10,
    playedAt: "2026-11-09T14:30:00Z",
    mode: "30s",
    difficulty: "easy",
    numbers: false,
    punctuation: false,
    wpm: 225,
    accuracy: 99.1,
  },
  {
    id: 9,
    playedAt: "2026-11-09T14:20:00Z",
    mode: "15s",
    difficulty: "hard",
    numbers: true,
    punctuation: false,
    wpm: 190,
    accuracy: 97.5,
  },
  {
    id: 8,
    playedAt: "2026-11-09T14:10:00Z",
    mode: "15s",
    difficulty: "medium",
    numbers: true,
    punctuation: true,
    wpm: 165,
    accuracy: 95.8,
  },
  {
    id: 7,
    playedAt: "2026-11-08T18:45:00Z",
    mode: "60s",
    difficulty: "hard",
    numbers: false,
    punctuation: true,
    wpm: 142,
    accuracy: 94.2,
  },
  {
    id: 6,
    playedAt: "2026-11-08T18:30:00Z",
    mode: "30s",
    difficulty: "easy",
    numbers: true,
    punctuation: false,
    wpm: 178,
    accuracy: 98.6,
  },
  {
    id: 5,
    playedAt: "2026-11-08T18:15:00Z",
    mode: "15s",
    difficulty: "medium",
    numbers: false,
    punctuation: false,
    wpm: 185,
    accuracy: 96.9,
  },
  {
    id: 4,
    playedAt: "2026-11-07T20:00:00Z",
    mode: "60s",
    difficulty: "easy",
    numbers: false,
    punctuation: false,
    wpm: 172,
    accuracy: 99.4,
  },
  {
    id: 3,
    playedAt: "2026-11-07T19:45:00Z",
    mode: "30s",
    difficulty: "hard",
    numbers: true,
    punctuation: true,
    wpm: 128,
    accuracy: 92.7,
  },
  {
    id: 2,
    playedAt: "2026-11-06T16:30:00Z",
    mode: "60s",
    difficulty: "medium",
    numbers: true,
    punctuation: false,
    wpm: 154,
    accuracy: 97.1,
  },
  {
    id: 1,
    playedAt: "2026-11-06T16:15:00Z",
    mode: "15s",
    difficulty: "easy",
    numbers: false,
    punctuation: true,
    wpm: 198,
    accuracy: 98.3,
  },
];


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

export const mockPlayerProfile: PlayerProfile = {
  id: 1,
  displayName: "PlayerName",
  username: "player_name",
  avatarUrl: null,
  country: {
    name: "Morocco",
    code: "MA",
  },
  joinedAt: "2026-09-23T12:00:00Z",
  globalRank: 200,
  stats: {
    bestWpm: 225,
    averageWpm: 156,
    accuracy: 80.2,
    racesWon: 50,
    totalRaces: 420,
  },
  recentGames,
};