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
  code: string;
  message: string;
}

export interface MatchRank {
  id: number;
  placement: number;
  outcome: "draw" | null;
  progress: number;
  wpm: number;
  accuracy: number;
  mistakes: number;
}

export interface MatchSnapshot {
  roomId: number | null;
  sessionId: number;
  selfId: number;
  phase: "countdown" | "running" | "finished" | "aborted";
  passage: string;
  duration: number;
  serverNow: number;
  startAt: number;
  endAt: number;
  players: { id: number; name: string; progress: number; hasStarted: boolean }[];
  selfInput: MatchInput & { lastProcessedSequence: number };
  ranking: MatchRank[] | null;
}
