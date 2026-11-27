import type { PlayerProfile, ProfileUpdate } from "../types/profile";
import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

const endpoint = import.meta.env.VITE_PROFILE_API_URL;

export async function fetchProfile(signal?: AbortSignal): Promise<PlayerProfile> {
  if (!endpoint) throw new Error("Set VITE_PROFILE_API_URL in .env.local and restart Vite.");
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  if (signal?.aborted) cancel();
  let timedOut = false;
  const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 15000);
  try {
    const response = await fetch(endpoint, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => null);
      const message = isObject(body) && typeof body.message === "string" ? body.message : `Profile API returned HTTP ${response.status}.`;
      throw new Error(message);
    }
    const data: unknown = await response.json();
    if (!isPlayerProfile(data)) throw new Error("Profile API returned invalid profile data.");
    return data;
  } catch (error) {
    if (timedOut) throw new Error("Profile request timed out. Please retry.");
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", cancel);
  }
}

export async function updateProfile(update: ProfileUpdate): Promise<ProfileUpdate> {
  const response = await apiClient("/api/users/me", {
    method: "PATCH",
    body: JSON.stringify(update),
  });
  if (!response.ok) await throwApiError(response);
  const data: unknown = await response.json();
  if (!isObject(data) || typeof data.username !== "string") {
    throw new Error("Profile API returned an invalid username.");
  }
  return { username: data.username };
}

export async function uploadProfileAvatar(file: File): Promise<string> {
  const body = new FormData();
  body.set("file", file);

  const response = await apiClient("/api/users/me/avatar", {
    method: "POST",
    body,
  });
  if (!response.ok) await throwApiError(response);

  const data: unknown = await response.json();
  if (!isObject(data) || typeof data.avatarUrl !== "string" || !data.avatarUrl) {
    throw new Error("Profile API returned an invalid avatar URL.");
  }
  return data.avatarUrl;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
const number = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const date = (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value));

function isPlayerProfile(value: unknown): value is PlayerProfile {
  if (!isObject(value) || !isObject(value.country) || !isObject(value.stats)) return false;
  return number(value.id) && typeof value.displayName === "string" && typeof value.username === "string" &&
    (value.avatarUrl === null || typeof value.avatarUrl === "string") &&
    typeof value.country.name === "string" && typeof value.country.code === "string" &&
    date(value.joinedAt) && number(value.globalRank) &&
    ["bestWpm", "averageWpm", "accuracy", "racesWon", "totalRaces"].every(key => number((value.stats as Record<string, unknown>)[key])) &&
    Array.isArray(value.recentGames) && value.recentGames.every(game =>
      isObject(game) && number(game.id) && date(game.playedAt) &&
      ["15s", "30s", "60s"].includes(String(game.mode)) &&
      ["easy", "medium", "hard"].includes(String(game.difficulty)) &&
      typeof game.numbers === "boolean" && typeof game.punctuation === "boolean" &&
      number(game.wpm) && number(game.accuracy));
}
