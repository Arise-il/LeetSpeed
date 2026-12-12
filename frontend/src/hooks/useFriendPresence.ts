import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { getFriends } from "../services/friendsApi";
import { ApiError, getErrorMessage } from "../services/apiError";
import { socket } from "../services/socket";
import type { FriendsResponse } from "../types/friends";

type PresenceUpdate = { userId: number; isOnline: boolean };

type PresenceState = {
  key: string;
  data: FriendsResponse | null;
  loading: boolean;
  error: string | null;
};

// HTTP supplies the initial list; Socket.IO keeps its presence fields current.
export function useFriendPresence(
  page: number,
  limit: number,
  refreshKey: number,
  enabled = true,
) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const active = enabled && userId !== null;
  const key = `${userId}:${page}:${limit}:${refreshKey}:${active}`;
  const [state, setState] = useState<PresenceState | null>(null);

  useEffect(() => {
    if (!active) return;

    let disposed = false;
    let requestVersion = 0;
    let pendingUpdates: Map<number, boolean> | null = null;

    async function loadFriends() {
      const version = ++requestVersion;
      const updates = new Map<number, boolean>();
      pendingUpdates = updates;
      setState({ key, data: null, loading: true, error: null });

      try {
        const response = await getFriends(page, limit);
        if (disposed || version !== requestVersion) return;

        // An event may arrive before the initial HTTP response finishes.
        const data = {
          ...response,
          items: response.items.map((friend) => ({
            ...friend,
            isOnline: socket.connected
              ? (updates.get(friend.userId) ?? friend.isOnline ?? null)
              : null,
          })),
        };
        setState({ key, data, loading: false, error: null });
      } catch (error) {
        if (disposed || version !== requestVersion) return;
        setState({
          key,
          data: null,
          loading: false,
          error: error instanceof ApiError || error instanceof TypeError
            ? getErrorMessage(error)
            : "We couldn't load your friends. Please try again.",
        });
      } finally {
        if (version === requestVersion) pendingUpdates = null;
      }
    }

    function onPresence(update: PresenceUpdate) {
      if (disposed || !socket.connected ||
          !Number.isSafeInteger(update?.userId) || update.userId <= 0 ||
          typeof update.isOnline !== "boolean") return;

      pendingUpdates?.set(update.userId, update.isOnline);
      setState((current) => {
        if (current?.key !== key || !current.data) return current;
        if (!current.data.items.some((friend) => friend.userId === update.userId &&
            friend.isOnline !== update.isOnline)) return current;
        return {
          ...current,
          data: {
            ...current.data,
            items: current.data.items.map((friend) => friend.userId === update.userId
              ? { ...friend, isOnline: update.isOnline }
              : friend),
          },
        };
      });
    }

    function onDisconnect() {
      pendingUpdates?.clear();
      // A lost local connection means presence is unknown, not offline.
      setState((current) => current?.key === key && current.data ? {
        ...current,
        data: {
          ...current.data,
          items: current.data.items.map((friend) => ({ ...friend, isOnline: null })),
        },
      } : current);
    }

    function onConnect() {
      // Recover any presence events missed while disconnected.
      void loadFriends();
    }

    socket.on("presence:updated", onPresence);
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    void loadFriends();

    return () => {
      disposed = true;
      socket.off("presence:updated", onPresence);
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, [active, key, page, limit]);

  const current = active && state?.key === key ? state : null;
  return {
    friends: current?.data ?? null,
    loading: active && (current?.loading ?? true),
    error: current?.error ?? null,
  };
}
