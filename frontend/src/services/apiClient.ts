
import type { RefreshResponse } from "../types/auth";
import { ApiError, throwApiError } from "./apiError";

type AuthHandlers = {
  getToken: () => string | null;
  setToken: (token: string) => void;
  onSessionExpired: () => void;
};

let authHandlers: AuthHandlers | null = null;
let refreshPromise: Promise<RefreshResponse> | null = null;

export function configureApiClient(handlers: AuthHandlers) {
  authHandlers = handlers;

  return () => {
    if (authHandlers === handlers) {
      authHandlers = null;
    }
  };
}

// Share one refresh request across concurrent callers.
export function refreshAccessToken(): Promise<RefreshResponse> {
  if (!refreshPromise) {
    const request = (async () => {
      const response = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        await throwApiError(response);
      }

      return (await response.json()) as RefreshResponse;
    })();

    refreshPromise = request;

    void request
      .finally(() => {
        if (refreshPromise === request) {
          refreshPromise = null;
        }
      })
      .catch(() => { });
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
    throw new ApiError(
      401,
      "UNAUTHENTICATED",
      "Your session has expired. Please sign in again.",
    );
  }

  function sendRequest(token: string): Promise<Response> {
    const headers = new Headers(options.headers);

    headers.set("Authorization", `Bearer ${token}`);

    if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    return fetch(url, {
      ...options,
      headers,
    });
  }

  let response = await sendRequest(originalToken);

  if (response.status !== 401) {
    return response;
  }

  let latestToken = auth.getToken();

  if (!latestToken) {
    throw new ApiError(
      401,
      "SESSION_EXPIRED",
      "Your session has expired. Please sign in again.",
    );
  }

  // Another request may have already refreshed the token.
  if (latestToken === originalToken) {
    try {
      const refreshed = await refreshAccessToken();

      latestToken = auth.getToken();

      if (!latestToken) {
        throw new ApiError(
          401,
          "SESSION_EXPIRED",
          "Your session has expired. Please sign in again.",
        );
      }

      if (latestToken === originalToken) {
        latestToken = refreshed.accessToken;
        auth.setToken(latestToken);
      }
    } catch (error) {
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

  // Do not retry a request after logout.
  if (!auth.getToken()) {
    throw new ApiError(
      401,
      "SESSION_EXPIRED",
      "Your session has expired. Please sign in again.",
    );
  }

  // Retry the original request once.
  response = await sendRequest(latestToken);

  return response;
}
