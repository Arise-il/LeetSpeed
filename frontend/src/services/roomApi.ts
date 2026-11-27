
import type { Room, RoomConfig, ReadyResponse, leaveResponse, startResponse } from "../types/room";
import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

export async function createRoom(config: RoomConfig): Promise<Room> {
  const response = await apiClient("/api/rooms/create", {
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

export async function setPlayerReady(roomId: number, isReady: boolean): Promise<ReadyResponse> {
  const response = await apiClient(`/api/rooms/${roomId}/ready`, {
    method: "POST",
    headers: {
      "Content-Type": "apllication/json"
    },
    body: JSON.stringify({ isReady })
  })

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as ReadyResponse;
}

export async function leaveRoom(roomId: number): Promise<leaveResponse> {
  const response = await apiClient(`/api/rooms/${roomId}/leave`, {
    method: "POST"
  })

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as leaveResponse;
}

export async function startMatch(roomId: number): Promise<startResponse> {
  const response = await apiClient(`/api/rooms/${roomId}/start`, {
    method: "POST"
  })

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as startResponse;
}