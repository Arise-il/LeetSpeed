import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { AuthContext } from "./AuthContext";
import { getCurrentUser, signout } from "../services/authApi";
import { configureApiClient, refreshAccessToken } from "../services/apiClient";
import { ApiError } from "../services/apiError";
import { clearRoomChatCache } from "../services/roomChatStorage";
import { socket, connectSocket, disconnectSocket } from "../services/socket";
import type { User } from "../types/auth";
import { useToast } from "../hooks/useToast";
import { isAdminToken } from "../utils/jwt";

type AuthProviderProps = { children: ReactNode };
type NoticeKind = "connection" | "session";
type ActiveNotice = { id: number; message: string };

export default function AuthProvider({ children }: AuthProviderProps) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const isAdmin = isAdminToken(accessToken);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userLoading, setUserLoading] = useState(false);
  const { showToast, dismissToast } = useToast();
  const noticesRef = useRef<Record<NoticeKind, ActiveNotice | null>>({
    connection: null,
    session: null,
  });

  const tokenRef = useRef<string | null>(null);
  const sessionVersion = useRef(0);
  const profileRequestId = useRef(0);
  const appliedProfileRequestId = useRef(0);

  function dismissNotice(kind: NoticeKind) {
    const current = noticesRef.current[kind];
    if (!current) return;
    dismissToast(current.id);
    noticesRef.current[kind] = null;
  }

  function showNotice(kind: NoticeKind, message: string) {
    const current = noticesRef.current[kind];
    // Socket.IO can fire repeated retry events; keep one notice per kind.
    if (current?.message === message) return;
    dismissNotice(kind);

    const id = showToast({
      title: kind === "connection" ? "Connection issue" : "Session notice",
      message,
      kind: kind === "connection" ? "warning" : "error",
      duration: kind === "connection" ? null : 8000,
    });
    noticesRef.current[kind] = { id, message };
  }

  function updateToken(token: string | null) {
    tokenRef.current = token;
    setAccessToken(token);
  }

  function clearSession(expired = false) {
    sessionVersion.current += 1;
    updateToken(null);
    setUser(null);
    setUserLoading(false);
    setAuthLoading(false);
    disconnectSocket();
    dismissNotice("connection");
    dismissNotice("session");
    if (expired) {
      showNotice("session", "Your session has expired. Please sign in again.");
    }
  }

  // Refresh shared profile data without hiding the existing user or restarting auth.
  const refreshUser = useCallback(async () => {
    if (!tokenRef.current) return;

    const version = sessionVersion.current;
    const requestId = ++profileRequestId.current;
    const profile = await getCurrentUser();

    // Ignore responses from an old session or an older completed request.
    if (
      version === sessionVersion.current &&
      tokenRef.current &&
      requestId > appliedProfileRequestId.current
    ) {
      appliedProfileRequestId.current = requestId;
      setUser(profile);
    }
  }, []);

  async function loadProfile(version: number) {
    if (version !== sessionVersion.current) return;
    setUserLoading(true);
    try {
      await refreshUser();
    } catch {
      if (version === sessionVersion.current && tokenRef.current) {
        showNotice("connection", "We couldn't load your profile. Please try again.");
      }
    } finally {
      if (version === sessionVersion.current) setUserLoading(false);
    }
  }

  // Reuse the existing HTTP client and its single-flight token refresh.
  useEffect(() => {
    return configureApiClient({
      getToken: () => tokenRef.current,
      setToken: (token) => updateToken(token),
      onSessionExpired: () => clearSession(true),
    });
  }, []);

  // Token changes update future Socket.IO handshakes without interrupting
  // the currently connected socket.
  useEffect(() => {
    if (accessToken) connectSocket(accessToken);
    else disconnectSocket();
  }, [accessToken]);

  useEffect(() => () => disconnectSocket(), []);

  useEffect(() => {
    let active = true;
    let renewalPending = false;
    let recoveryPending = false;
    let renewalTimer: ReturnType<typeof setTimeout> | null = null;
    let socketRefresh: Promise<string | null> | null = null;
    let lastRejectedHandshakeToken: string | null = null;

    function finishRenewal() {
      renewalPending = false;
      if (renewalTimer !== null) {
        clearTimeout(renewalTimer);
        renewalTimer = null;
      }
    }

    // Shared by expiration warnings and explicit reconnects. A logout or a
    // different login invalidates the result, even if the HTTP call completes.
    function refreshForSocket(): Promise<string | null> {
      if (socketRefresh) return socketRefresh;
      const version = sessionVersion.current;
      const previousToken = tokenRef.current;
      if (!previousToken) return Promise.resolve(null);

      const request = (async () => {
        try {
          const refreshed = await refreshAccessToken();
          if (!active || version !== sessionVersion.current || !tokenRef.current) {
            return null;
          }
          // HTTP requests may have installed the token from this same refresh.
          const token = tokenRef.current !== previousToken
            ? tokenRef.current
            : refreshed.accessToken;
          updateToken(token);
          socket.auth = { token };
          return token;
        } catch (error) {
          if (active && version === sessionVersion.current && tokenRef.current) {
            if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
              clearSession(true);
            } else {
              showNotice("connection", "Unable to renew the live connection. We'll try again.");
            }
          }
          return null;
        }
      })();

      socketRefresh = request;
      void request.finally(() => {
        if (socketRefresh === request) socketRefresh = null;
      });
      return request;
    }

    async function handleExpiring() {
      if (!active || renewalPending || !socket.connected || !tokenRef.current) return;
      renewalPending = true;
      const connectionId = socket.id;
      const token = await refreshForSocket();
      if (!active || !token || !socket.connected || socket.id !== connectionId) {
        finishRenewal();
        return;
      }
      socket.emit("auth:refresh", { token });
      renewalTimer = setTimeout(() => {
        if (!active) return;
        finishRenewal();
        showNotice("connection", "Live authentication wasn't confirmed. Reconnection may be needed.");
      }, 10000);
    }

    async function recoverConnection() {
      if (!active || recoveryPending || !tokenRef.current) return;
      recoveryPending = true;
      try {
        const token = await refreshForSocket();
        if (active && token && !socket.connected && !socket.active) {
          connectSocket(token);
        }
      } finally {
        recoveryPending = false;
      }
    }

    function handleConnect() {
      lastRejectedHandshakeToken = null;
      dismissNotice("connection");
    }

    function handleConnectError(error: Error) {
      if (!active || !tokenRef.current) return;
      if (error.message === "Unauthorized") {
        const failedToken = tokenRef.current;
        if (failedToken === lastRejectedHandshakeToken) {
          showNotice("connection", "Live connection authentication failed. Please sign out and sign in again.");
          return;
        }
        lastRejectedHandshakeToken = failedToken;
        void recoverConnection();
        return;
      }
      showNotice("connection", "Live connection unavailable. Reconnecting automatically…");
    }

    function handleDisconnect(reason: string) {
      finishRenewal();
      if (!active || !tokenRef.current) return;
      showNotice("connection", "Live connection lost. Reconnecting…");
      if (reason === "io server disconnect") {
        // Socket.IO will NOT reconnect automatically after this reason.
        void recoverConnection();
      }
      // Transport failures are already retried by Socket.IO.
    }

    function handleRefreshFailed() {
      finishRenewal();
      if (active && tokenRef.current) {
        showNotice("connection", "Live authentication renewal was rejected. Trying to recover…");
      }
    }

    function handleExpired() {
      finishRenewal();
      if (active && tokenRef.current) {
        showNotice("connection", "Your live connection expired. Reconnecting securely…");
      }
      // The gateway disconnects next; the disconnect handler recovers then.
    }

    socket.on("connect", handleConnect);
    socket.on("connect_error", handleConnectError);
    socket.on("disconnect", handleDisconnect);
    socket.on("auth:expiring", handleExpiring);
    socket.on("auth:refreshed", finishRenewal);
    socket.on("auth:refresh_failed", handleRefreshFailed);
    socket.on("auth:expired", handleExpired);

    return () => {
      active = false;
      finishRenewal();
      socket.off("connect", handleConnect);
      socket.off("connect_error", handleConnectError);
      socket.off("disconnect", handleDisconnect);
      socket.off("auth:expiring", handleExpiring);
      socket.off("auth:refreshed", finishRenewal);
      socket.off("auth:refresh_failed", handleRefreshFailed);
      socket.off("auth:expired", handleExpired);
    };
  }, []);

  // Restore the HTTP authentication session on initial load.
  useEffect(() => {
    let cancelled = false;
    const version = sessionVersion.current;
    async function restoreSession() {
      try {
        const tokens = await refreshAccessToken();
        if (cancelled || version !== sessionVersion.current) return;
        updateToken(tokens.accessToken);
        await loadProfile(version);
      } catch {
        if (!cancelled && version === sessionVersion.current) {
          updateToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled && version === sessionVersion.current) setAuthLoading(false);
      }
    }
    void restoreSession();
    return () => { cancelled = true; };
  }, []);

  function login(token: string) {
    sessionVersion.current += 1;
    const version = sessionVersion.current;
    dismissNotice("connection");
    dismissNotice("session");
    updateToken(token);
    setUser(null);
    setAuthLoading(false);
    void loadProfile(version);
  }

  async function logout(token: string) {
    clearSession();
    if (user) clearRoomChatCache(user.id);
    try {
      await signout(token);
    } catch (error) {
      showNotice("session", "Signed out locally, but the server couldn't confirm logout.");
      throw error;
    }
  }

  return (
    <AuthContext.Provider value={{
      accessToken, user, authLoading, userLoading, isAdmin, refreshUser, login, logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
