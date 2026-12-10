import type {
  JoinMatchmakingResponse,
  LeaveMatchmakingResponse,
  MatchmakingStatus,
  MatchDetails
} from "../types/matchmaking";

import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

export async function joinMatchmaking(): Promise<JoinMatchmakingResponse> {
  const response = await apiClient("/api/match/join", {
    method: "POST",
  });

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as JoinMatchmakingResponse;
}

export async function leaveMatchmaking(
  queueId: string
): Promise<LeaveMatchmakingResponse> {
  const response = await apiClient("/api/match/leave", {
    method: "DELETE",
    body: JSON.stringify({ queueId }),
  });

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as LeaveMatchmakingResponse;
}

export async function getMatchmakingStatus(): Promise<MatchmakingStatus> {
  const response = await apiClient("/api/match/status");

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as MatchmakingStatus;
}

export async function getMatchDetails(
  sessionId: number,
  signal?: AbortSignal,
): Promise<MatchDetails> {
  const response = await apiClient(
    `/api/matches/${sessionId}`,
    { signal },
  );

  if (!response.ok)
    await throwApiError(response);

  return (await response.json()) as MatchDetails;
}
