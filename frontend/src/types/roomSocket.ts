import type { Room } from "./room";

export type RoomSocketEvent =
  | {
      type: "room:updated";
      room: Room;
    }
  | {
      type: "room:closed";
      roomId: number;
    }
  | {
      type: "match:starting";
      roomId: number;
      matchId: number;
    }
  | {
      type: "match:finished";
      roomId: number;
      matchId: number;
    };