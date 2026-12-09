export type RaceAction =
  | { kind: "type"; character: string }
  | { kind: "deleteCharacter" }
  | { kind: "deleteWord" };

export interface MatchInput {
  typed: string;
  correctAttempts: number;
  mistakes: number;
}

export interface MatchProgressBatch {
  sessionId: number;
  sequence: number;
  actions: RaceAction[];
}

export interface MatchProgressAck extends MatchInput {
  ok: true;
  sessionId: number;
  lastProcessedSequence: number;
}

export interface MatchSocketError {
  ok?: false;
  sessionId?: number;
  roomId?: number;
  code: string;
  message: string;
}

export interface MatchRank {
  id: number;
  placement: number;
  progress: number;
  wpm: number;
  accuracy: number;
  mistakes: number;
}

export interface MatchSnapshot {
  roomId: number;
  sessionId: number | null;
  selfId: number;
  phase: "waiting" | "countdown" | "running" | "finished";
  passage: string | null;
  duration: number;
  serverNow: number;
  startAt: number | null;
  endAt: number | null;
  players: { id: number; name: string; progress: number; hasStarted: boolean }[];
  selfInput?: (MatchInput & { lastProcessedSequence: number }) | null;
  ranking?: MatchRank[] | null;
}
