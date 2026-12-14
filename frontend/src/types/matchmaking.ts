export interface MatchmakingOpponent {
  id: number;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
}

export interface MatchmakingIdle {
  status: "idle";
}

export interface MatchmakingSearching {
  status: "searching";
  queueId: string;
  joinedAt: string;
  expiresAt: string;
}

export interface MatchmakingMatched {
  status: "matched";
  queueId: string;
  sessionId: number;
  opponent: MatchmakingOpponent;
}

export interface MatchmakingCancelled {
  status: "cancelled";
  queueId: string;
}

export interface MatchmakingTimeout {
  status: "timeout";
  queueId: string;
}

export type MatchmakingStatus =
  | MatchmakingIdle
  | MatchmakingSearching
  | MatchmakingMatched
  | MatchmakingCancelled
  | MatchmakingTimeout;

export type JoinMatchmakingResponse =
  | MatchmakingSearching
  | MatchmakingMatched;

export type LeaveMatchmakingResponse =
  | MatchmakingCancelled
  | MatchmakingMatched
  | MatchmakingTimeout;

export interface MatchFoundEvent {
  queueId: string;
  sessionId: number;
  opponent: MatchmakingOpponent;
}

export interface MatchmakingTimeoutEvent {
  queueId: string;
  reason: "NO_OPPONENT_FOUND";
}

export interface MatchDetails {
  players: { id: number; name: string; avatarUrl: string | null }[];
  status: string;
  startedAt: string | null;
}