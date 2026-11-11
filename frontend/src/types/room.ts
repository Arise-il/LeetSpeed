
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
  rating: number;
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
