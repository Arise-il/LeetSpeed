import { useEffect, useRef, useState, type ReactNode } from "react";

import { AuthContext } from "./AuthContext";

import { getCurrentUser, signout } from "../services/authApi";

import { configureApiClient, refreshAccessToken } from "../services/apiClient";

import type { User } from "../types/auth";
import { connectSocket, disconnectSocket } from "../services/socket";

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
