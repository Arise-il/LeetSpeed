
import type { Room, RoomConfig } from "../types/room";
import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

export async function createRoom(config: RoomConfig): Promise<Room> {
  const response = await apiClient("/api/rooms", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(config),
  });

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as Room;
}

export async function getRoom(roomId: number): Promise<Room> {
  const response = await apiClient(`/api/rooms/${roomId}`);

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as Room;
}

export async function joinRoom(roomCode: string): Promise<Room> {
  const response = await apiClient(`/api/rooms/join`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ roomCode })
  });

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as Room;
}

export async function updateRoom(roomId: number, config: RoomConfig): Promise<Room> {
  const response = await apiClient(`/api/rooms/${roomId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(config)
  });

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as Room;
}
