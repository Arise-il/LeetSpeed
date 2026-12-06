import type { PlayerProfile, ProfileUpdate } from "../types/profile";
import { apiClient } from "./apiClient";
import { throwApiError } from "./apiError";

export async function fetchProfile(
  signal?: AbortSignal,
  userId?: number,
): Promise<PlayerProfile> {
  const path = userId === undefined ? "/api/profile" : `/api/users/${userId}`;
  const response = await apiClient(path, { signal });
  if (!response.ok) await throwApiError(response);

  const data: unknown = await response.json();
  if (!isObject(data) || typeof data.username !== "string") {
    throw new Error("Profile API returned invalid profile data.");
  }
  return data as unknown as PlayerProfile;
}

export async function updateProfile(
  update: ProfileUpdate,
): Promise<ProfileUpdate> {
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
  if (
    !isObject(data) ||
    typeof data.avatarUrl !== "string" ||
    !data.avatarUrl
  ) {
    throw new Error("Profile API returned an invalid avatar URL.");
  }
  return data.avatarUrl;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
