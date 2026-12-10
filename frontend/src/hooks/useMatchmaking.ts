import { useState, useRef, useEffect, useCallback } from "react";

import type {
  MatchmakingStatus,
  MatchFoundEvent,
  MatchmakingTimeoutEvent,
} from "../types/matchmaking";

import {
  joinMatchmaking,
  leaveMatchmaking,
  getMatchmakingStatus,
} from "../services/matchmakingApi";

import { getErrorMessage } from "../services/apiError";
import { socket } from "../services/socket";

export function useMatchmaking() {
  // UI states
  const [status, setStatus] = useState<MatchmakingStatus>({
    status: "idle",
  });

  const [isJoining, setIsJoining] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isRecovering, setIsRecovering] = useState(true);
  const [isConnected, setIsConnected] = useState(socket.connected);
  const [isStatusKnown, setIsStatusKnown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Internal references
  const statusRef = useRef<MatchmakingStatus>({
    status: "idle",
  });

  const busyRef = useRef(false);
  const recoveryPendingRef = useRef(false);
  const mountedRef = useRef(false);

  // Update both state and reference
  const updateStatus = useCallback(
    (nextStatus: MatchmakingStatus) => {
      statusRef.current = nextStatus;
      setStatus(nextStatus);
    },
    [],
  );

  // Recover the authoritative backend state
  const recoverStatus = useCallback(
    async (clearError = true) => {
      if (!mountedRef.current) return;

      if (busyRef.current) {
        recoveryPendingRef.current = true;
        return;
      }

      busyRef.current = true;
      setIsRecovering(true);

      if (clearError) setError(null);

      try {
        do {
          recoveryPendingRef.current = false;

          try {
            const response = await getMatchmakingStatus();

            if (!mountedRef.current) return;

            if (!recoveryPendingRef.current) {
              updateStatus(response);
              setIsStatusKnown(true);

              if (response.status === "matched") {
                setError(null);
              }
            }
          } catch (error) {
            if (!mountedRef.current) return;

            setIsStatusKnown(false);
            setError(getErrorMessage(error));
          }
        } while (
          recoveryPendingRef.current &&
          mountedRef.current
        );
      } finally {
        busyRef.current = false;

        if (mountedRef.current) {
          setIsRecovering(false);
        }
      }
    },
    [updateStatus],
  );

  // Execute a join or cancel request
  const runAction = useCallback(
    async (
      action: () => Promise<MatchmakingStatus>,
      kind: "join" | "cancel",
    ) => {
      if (busyRef.current || !mountedRef.current) return;

      busyRef.current = true;
      setError(null);

      const setLoading =
        kind === "join" ? setIsJoining : setIsCancelling;

      setLoading(true);

      let failed = false;

      try {
        const response = await action();

        if (mountedRef.current) {
          updateStatus(response);
          setIsStatusKnown(true);
        }
      } catch (error) {
        failed = true;

        if (mountedRef.current) {
          setIsStatusKnown(false);
          setError(getErrorMessage(error));
        }
      } finally {
        busyRef.current = false;

        if (mountedRef.current) {
          setLoading(false);

          if (failed || recoveryPendingRef.current) {
            await recoverStatus(false);
          }
        }
      }
    },
    [updateStatus, recoverStatus],
  );

  // Join matchmaking
  const join = useCallback(async () => {
    const current = statusRef.current;

    if (
      !isStatusKnown ||
      !socket.connected ||
      current.status === "searching" ||
      current.status === "matched"
    ) {
      return;
    }

    await runAction(joinMatchmaking, "join");
  }, [isStatusKnown, runAction]);

  // Cancel matchmaking
  const cancel = useCallback(async () => {
    const current = statusRef.current;

    if (
      !isStatusKnown ||
      current.status !== "searching"
    ) {
      return;
    }

    await runAction(
      () => leaveMatchmaking(current.queueId),
      "cancel",
    );
  }, [isStatusKnown, runAction]);

  // Socket.IO listeners
  useEffect(() => {
    mountedRef.current = true;
    setIsConnected(socket.connected);

    function handleMatchFound(data: MatchFoundEvent) {
      if (busyRef.current) {
        recoveryPendingRef.current = true;
        return;
      }

      const current = statusRef.current;

      if (
        current.status === "searching" &&
        current.queueId === data.queueId
      ) {
        updateStatus({
          status: "matched",
          queueId: data.queueId,
          sessionId: data.sessionId,
          opponent: data.opponent,
        });

        setError(null);
        setIsStatusKnown(true);
      } else if (current.status === "idle") {
        void recoverStatus();
      }
    }

    function handleTimeout(data: MatchmakingTimeoutEvent) {
      if (busyRef.current) {
        recoveryPendingRef.current = true;
        return;
      }

      const current = statusRef.current;

      if (
        current.status === "searching" &&
        current.queueId === data.queueId
      ) {
        updateStatus({
          status: "timeout",
          queueId: data.queueId,
        });

        setIsStatusKnown(true);
      } else if (current.status === "idle") {
        void recoverStatus();
      }
    }

    function handleConnect() {
      setIsConnected(true);
      void recoverStatus();
    }

    function handleDisconnect() {
      setIsConnected(false);
    }

    socket.on("match:found", handleMatchFound);
    socket.on("matchmaking:timeout", handleTimeout);
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);

    // Initial state recovery
    void recoverStatus();

    return () => {
      mountedRef.current = false;

      socket.off("match:found", handleMatchFound);
      socket.off("matchmaking:timeout", handleTimeout);
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
    };
  }, [updateStatus, recoverStatus]);

  const isReconnecting =
    isRecovering ||
    (!isConnected && status.status === "searching");

  return {
    status,
    isJoining,
    isCancelling,
    isRecovering,
    isReconnecting,
    isConnected,
    isStatusKnown,
    error,
    join,
    cancel,
    recoverStatus,
  };
}