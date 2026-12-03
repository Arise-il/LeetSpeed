
export type RoomConfig = {
  paragraphMode: "random" | "custom";
  difficulty: "easy" | "medium" | "hard" | null;
  paragraph: string;
  maxTime: number;
  maxPlayers: 2 | 3 | 4;
};

export type RoomPlayer = {
  id: number;
  name: string;
  eloRating: number;
  avatarUrl: string | null;
  isReady: boolean;
};

export type Room = {
  roomId: number;
  roomCode: string;
  ownerId: number;
  status: "waiting" | "starting" | "racing" | "finished";
  config: RoomConfig;
  players: RoomPlayer[];
  currentMatchId: number | null;
};

export type ReadyResponse = {
  roomId: number,
  playerId: number,
  isReady: boolean,
  canStart: boolean
}

export type leaveResponse = {
  roomId: number,
  left: boolean,
  roomClosed: boolean
}

export type startResponse = {
  matchId: number,
  roomId: number,
  status: string
}