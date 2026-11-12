
import type { Room, RoomConfig } from "../types/room";
import { apiClient } from "./apiClient";

export async function createRoom(config: RoomConfig): Promise<Room> {
  const response = await apiClient("/api/rooms", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(config),
  });

  if (!response.ok) {
    throw new Error(`Failed to create room: ${response.status}`);
  }

  return (await response.json()) as Room;
}

export async function getRoom(roomId: number): Promise<Room> {
  const response = await apiClient(`/api/rooms/${roomId}`);

  if (!response.ok) {
    throw new Error(`Failed to get room: ${response.status}`);
  }

  return (await response.json()) as Room;
}

export async function joinRoom(roomCode: string): Promise<Room> {
    const response = await apiClient(`/api/rooms/join`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({roomCode})
    });

    if (!response.ok)
        throw new Error(`Failed to join room: ${response.status}`);

    return (await response.json()) as Room;
}
