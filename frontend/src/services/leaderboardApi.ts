import type { Leaderboard } from "../types/leaderboard";
import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

export async function fetchLeaderboard(signal?: AbortSignal): Promise<Leaderboard> {
  const response = await apiClient("/api/leaderboard?limit=100&page=1", { signal });
  if (!response.ok) await throwApiError(response);
  return response.json() as Promise<Leaderboard>;
}
