export type PlayerCount = 2 | 3 | 4;
export interface RaceSettings {
  playerCount: PlayerCount;
  duration: number; // Seconds.
  text: string;
}
export interface MockPlayer {
  id: string;
  name: string;
  color: string;
  car: string;
  flag: string;
  wpm: number;
}
export interface RacePlayer extends MockPlayer {
  avatarUrl?: string | null;
  progress: number;
  correctCharacters: number;
  accuracy: number;
  mistakes: number;
  finishedAt: number | null;
}

// Wire data contains asset identifiers, never frontend build paths.
export interface RoomPlayer extends Omit<RacePlayer, "car" | "flag"> {
  skin: number;
}
export interface RoomSnapshot {
  sessionId: string;
  roomId: string;
  selfId: string;
  serverNow: number;
  countdownAt: number;
  startAt: number;
  endAt: number;
  phase: "waiting" | "countdown" | "running" | "awaiting_results" | "finished";
  settings: RaceSettings;
  players: RoomPlayer[];
  ranking: RoomPlayer[] | null;
}
export interface RaceSubmission {
  sequence: number;
  typed: string;
  total: number;
  mistakes: number;
  finishedAt: number | null;
  final: boolean;
}
