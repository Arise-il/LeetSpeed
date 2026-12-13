import type { Room, RoomConfig, ReadyResponse, leaveResponse, startResponse } from "../types/room";
import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

// Prisma returns uppercase enum values. React uses lowercase values.
// Apply the same normalization to HTTP responses and socket snapshots.
export function normalizeRoom(room: Room): Room {
  return {
    ...room,
    status: room.status.toLowerCase() as Room["status"],
    config: {
      ...room.config,
      paragraphMode: room.config.paragraphMode.toLowerCase() as RoomConfig["paragraphMode"],
      difficulty: (room.config.difficulty?.toLowerCase() ?? null) as RoomConfig["difficulty"],
    },
  };
}

// PATCH receives only the fields relevant to the selected paragraph mode.
function getUpdatePayload(config: RoomConfig) {
  const { paragraphMode, difficulty, paragraph, maxTime, maxPlayers } = config;
  const common = { paragraphMode, maxTime, maxPlayers };

  if (paragraphMode === "custom") {
    return { ...common, paragraph };
  }

  if (!difficulty) {
    throw new Error("Difficulty is required for random paragraph mode.");
  }

  return { ...common, difficulty };
}

/** Return the authenticated user's current room, if any. */
export async function getActiveRoom(): Promise<{ roomId: number | null }> {
  const response = await apiClient("/api/rooms/me");

  if (!response.ok)
    await throwApiError(response);

  const data: unknown = await response.json();
  if (
    typeof data !== "object" || data === null ||
    !("roomId" in data) ||
    !(data.roomId === null ||
      (typeof data.roomId === "number" && Number.isSafeInteger(data.roomId) && data.roomId > 0))
  ) {
    throw new Error("Invalid active room response");
  }

  return { roomId: data.roomId };
}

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

  return normalizeRoom((await response.json()) as Room);
}

export async function getRoom(roomId: number): Promise<Room> {
  const response = await apiClient(`/api/rooms/${roomId}`);

  if (!response.ok)
    await throwApiError(response);

  return normalizeRoom((await response.json()) as Room);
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

  return normalizeRoom((await response.json()) as Room);
}

export async function updateRoom(roomId: number, config: RoomConfig): Promise<Room> {
  const response = await apiClient(`/api/rooms/${roomId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(getUpdatePayload(config))
  });

  if (!response.ok)
    await throwApiError(response);

  return normalizeRoom((await response.json()) as Room);
}

export async function setPlayerReady(roomId: number, isReady: boolean): Promise<ReadyResponse> {
  const response = await apiClient(`/api/rooms/${roomId}/ready`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ isReady: String(isReady) })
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
