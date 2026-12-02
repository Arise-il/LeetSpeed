import { useEffect, useRef, useState, type ReactNode } from "react";

import { AuthContext } from "./AuthContext";

import { getCurrentUser, signout } from "../services/authApi";

import { configureApiClient, refreshAccessToken } from "../services/apiClient";

import type { User } from "../types/auth";
import { socket, connectSocket, disconnectSocket } from "../services/socket";
import { ApiError } from "../services/apiError";

type AuthProviderProps = {
  children: ReactNode;
};

export default function AuthProvider({ children }: AuthProviderProps) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userLoading, setUserLoading] = useState(false);

  const tokenRef = useRef<string | null>(null);

  // Changes when the authenticated session changes.
  // Used to ignore outdated profile requests.
  const sessionVersion = useRef(0);

  function updateToken(token: string | null) {
    tokenRef.current = token;
    setAccessToken(token);
  }

  function clearSession() {
    sessionVersion.current += 1;
    updateToken(null);
    setUser(null);
    setUserLoading(false);
    setAuthLoading(false);
    disconnectSocket();
  }

  async function loadProfile(version: number) {
    if (version !== sessionVersion.current) {
      return;
    }

    setUserLoading(true);

    try {
      const profile = await getCurrentUser();
      if (version === sessionVersion.current) {
        setUser(profile);
      }
    } catch (error) {
      if (version === sessionVersion.current) {
        console.error("Failed to load user profile:", error);
      }
    } finally {
      if (version === sessionVersion.current) {
        setUserLoading(false);
      }
    }
  }

  // Connect the centralized API client to React state.
  useEffect(() => {
    return configureApiClient({
      getToken: () => tokenRef.current,

      setToken: (token) => {
        updateToken(token);
      },

      onSessionExpired: () => {
        clearSession();
      },
    });
  }, []);

  // Keep one shared Socket.IO connection for the authenticated session.
  // Changing the access token updates future handshakes without disconnecting.
  useEffect(() => {
    if (accessToken) {
      connectSocket(accessToken);
    } else {
      disconnectSocket();
    }
  }, [accessToken]);

  useEffect(() => {
    return () => disconnectSocket();
  }, []);

  // Renew authentication on the existing Socket.IO connection.
  // The HTTP layer already deduplicates simultaneous refresh requests.
  useEffect(() => {
    let active = true;
    let renewalPending = false;
    let confirmationTimer: ReturnType<typeof setTimeout> | null = null;

    function finishRenewal() {
      renewalPending = false;
      if (confirmationTimer !== null) {
        clearTimeout(confirmationTimer);
        confirmationTimer = null;
      }
    }

    async function handleExpiring() {
      if (!active || renewalPending || !socket.connected || !tokenRef.current) {
        return;
      }

      renewalPending = true;
      const version = sessionVersion.current;
      const connectionId = socket.id;
      const originalToken = tokenRef.current;

      try {
        const refreshed = await refreshAccessToken();

        // A logout, a new login, or component unmount invalidates this result.
        if (!active || version !== sessionVersion.current || !tokenRef.current) {
          finishRenewal();
          return;
        }

        // Another HTTP caller might have already installed this fresh token.
        const token = tokenRef.current !== originalToken
          ? tokenRef.current
          : refreshed.accessToken;

        // Do not reconnect a socket just to renew its authentication.
        // A later connection will pick up the new token from socket.auth.
        updateToken(token);
        socket.auth = { token };

        if (!socket.connected || socket.id !== connectionId) {
          finishRenewal();
          return;
        }

        socket.emit("auth:refresh", { token });

        // Bound the time spent waiting for the server acknowledgment.
        confirmationTimer = setTimeout(() => {
          if (!active) return;
          console.warn("Socket.IO authentication renewal was not confirmed");
          finishRenewal();
        }, 10000);
      } catch (error) {
        finishRenewal();
        if (!active || version !== sessionVersion.current) return;

        console.error("Socket.IO HTTP token refresh failed:", error);

        // A rejected refresh session means the user must sign in again.
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          clearSession();
        }
      }
    }

    function handleRefreshed() {
      finishRenewal();
    }

    function handleRefreshFailed() {
      finishRenewal();
    }

    socket.on("auth:expiring", handleExpiring);
    socket.on("auth:refreshed", handleRefreshed);
    socket.on("auth:refresh_failed", handleRefreshFailed);
    socket.on("auth:expired", finishRenewal);
    socket.on("disconnect", finishRenewal);

    return () => {
      active = false;
      finishRenewal();
      socket.off("auth:expiring", handleExpiring);
      socket.off("auth:refreshed", handleRefreshed);
      socket.off("auth:refresh_failed", handleRefreshFailed);
      socket.off("auth:expired", finishRenewal);
      socket.off("disconnect", finishRenewal);
    };
  }, []);


  // Restore authentication when the application starts.
  useEffect(() => {
    let cancelled = false;
    const version = sessionVersion.current;

    async function restoreSession() {
      try {
        const tokens = await refreshAccessToken();

        if (cancelled || version !== sessionVersion.current) {
          return;
        }

        updateToken(tokens.accessToken);

        await loadProfile(version);
      } catch {
        if (!cancelled && version === sessionVersion.current) {
          updateToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled && version === sessionVersion.current) {
          setAuthLoading(false);
        }
      }
    }

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  function login(token: string) {
    sessionVersion.current += 1;

    const version = sessionVersion.current;

    updateToken(token);
    setUser(null);
    setAuthLoading(false);

    void loadProfile(version);
  }

  async function logout(accessToken : string) {
    clearSession();

    try {
      await signout(accessToken);
    } catch (error) {
      console.error("Failed to revoke refresh session:", error);
      throw error;
    }
  }

  return (
    <AuthContext.Provider
      value={{
        accessToken,
        user,
        authLoading,
        userLoading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
