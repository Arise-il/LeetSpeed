import { apiClient } from "../../services/apiClient";
import { ApiError, throwApiError } from "../../services/apiError";
import type {
  AdminStats,
  AdminUsersQuery,
  AdminUsersResponse,
  AdminUserDetails,
  UpdateUserStatusRequest,
  UpdateUserStatusResponse,
  AdminParagraphsQuery,
  AdminParagraphsResponse,
  AdminParagraph,
  CreateParagraphRequest,
  UpdateParagraphRequest,
} from "../types/admin";

const BASE = "/api/admin";

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await apiClient(`${BASE}${path}`, options);
  if (!response.ok) await throwApiError(response);
  return (await response.json()) as T;
}

export function getAdminStats(signal?: AbortSignal): Promise<AdminStats> {
  return requestJson<AdminStats>("/stats", { signal });
}

export function getAdminUsers(
  { page = 1, limit = 10, search }: AdminUsersQuery = {},
  signal?: AbortSignal,
): Promise<AdminUsersResponse> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  const value = search?.trim();
  if (value) params.set("search", value);
  return requestJson<AdminUsersResponse>(`/users?${params}`, { signal });
}

export function getAdminUserDetails(
  userId: number,
  signal?: AbortSignal,
): Promise<AdminUserDetails> {
  return requestJson<AdminUserDetails>(`/users/${userId}`, { signal });
}

export function updateAdminUserStatus(
  userId: number,
  body: UpdateUserStatusRequest,
): Promise<UpdateUserStatusResponse> {
  return requestJson<UpdateUserStatusResponse>(`/users/${userId}/status`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function getAdminParagraphs(
  { page = 1, limit = 10, difficulty }: AdminParagraphsQuery = {},
  signal?: AbortSignal,
): Promise<AdminParagraphsResponse> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (difficulty) params.set("difficulty", difficulty);
  return requestJson<AdminParagraphsResponse>(`/paragraphs?${params}`, { signal });
}

// Paragraph validation errors can contain a string or an array, in either
// the custom error envelope or the framework's top-level response.
async function requestParagraph(path: string, options: RequestInit): Promise<AdminParagraph> {
  const response = await apiClient(`${BASE}${path}`, options);
  if (response.status === 400) {
    let data: { error?: { code?: unknown; message?: unknown }; message?: unknown; code?: unknown } | null = null;
    try { data = await response.json(); } catch { /* Non-JSON response. */ }
    const messages = [data?.error?.message, data?.message];
    const message = messages.map((value) => typeof value === "string" ? value.trim()
      : Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && !!item.trim()).join("; ") : "")
      .find(Boolean) || "The paragraph does not meet the validation requirements.";
    const code = data?.error?.code ?? data?.code;
    throw new ApiError(400, typeof code === "string" ? code : "VALIDATION_ERROR", message);
  }
  if (!response.ok) await throwApiError(response);
  return (await response.json()) as AdminParagraph;
}

export function createAdminParagraph(body: CreateParagraphRequest): Promise<AdminParagraph> {
  return requestParagraph("/paragraphs", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function updateAdminParagraph(
  paragraphId: number,
  body: UpdateParagraphRequest,
): Promise<AdminParagraph> {
  return requestParagraph(`/paragraphs/${paragraphId}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function deleteAdminParagraph(paragraphId: number): Promise<void> {
  const response = await apiClient(`${BASE}/paragraphs/${paragraphId}`, {
    method: "DELETE",
  });
  if (!response.ok) await throwApiError(response);
  // DELETE returns 204; there is no JSON response to parse.
}
