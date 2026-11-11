
import type { RefreshResponse } from "../types/auth";

type AuthHandlers = {
  getToken: () => string | null;
  setToken: (token: string) => void;
  onSessionExpired: () => void;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let authHandlers: AuthHandlers | null = null;
let refreshPromise: Promise<RefreshResponse> | null = null;

export function configureApiClient(handlers: AuthHandlers) {
  authHandlers = handlers;

  // Clean up when AuthProvider unmounts.
  return () => {
    if (authHandlers === handlers) {
      authHandlers = null;
    }
  };
}

// One shared refresh request for concurrent callers.
export function refreshAccessToken(): Promise<RefreshResponse> {
  if (!refreshPromise) {
    const request = (async () => {
      const response = await fetch("/auth/refresh", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new ApiError(
          response.status,
          "Failed to refresh access token",
        );
      }

      return (await response.json()) as RefreshResponse;
    })();

    refreshPromise = request;

    void request.finally(() => {
      if (refreshPromise === request) {
        refreshPromise = null;
      }
    }).catch(() => {});
  }

  return refreshPromise;
}

export async function apiClient(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const auth = authHandlers;

  if (!auth) {
    throw new Error("API client is not configured");
  }

  const originalToken = auth.getToken();

  if (!originalToken) {
    throw new ApiError(401, "User is not authenticated");
  }

  function sendRequest(token: string): Promise<Response> {
    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${token}`);

    return fetch(url, {
      ...options,
      headers,
    });
  }

  let response = await sendRequest(originalToken);

  if (response.status !== 401) {
    return response;
  }

  // Another request might already have refreshed the token.
  let latestToken = auth.getToken();

  if (!latestToken) {
    throw new ApiError(401, "Session ended");
  }

  if (latestToken === originalToken) {
    try {
      const refreshed = await refreshAccessToken();

      // The user may have logged out while refresh was pending.
      latestToken = auth.getToken();

      if (!latestToken) {
        throw new ApiError(401, "Session ended");
      }

      // Do not overwrite a newer token from another request.
      if (latestToken === originalToken) {
        latestToken = refreshed.accessToken;
        auth.setToken(latestToken);
      }
    } catch (error) {
      // Reject the session only if the refresh cookie was
      // rejected and this is still the same session.
      const sessionRejected =
        error instanceof ApiError &&
        (error.status === 401 || error.status === 403);

      if (
        sessionRejected &&
        auth.getToken() === originalToken
      ) {
        auth.onSessionExpired();
      }

      throw error;
    }
  }

  // If logout happened, never retry with the old token.
  if (!auth.getToken()) {
    throw new ApiError(401, "Session ended");
  }

  // Retry at most once.
  response = await sendRequest(latestToken);

  return response;
}
