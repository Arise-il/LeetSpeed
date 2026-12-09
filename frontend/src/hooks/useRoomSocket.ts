
import { useEffect, useRef } from "react";
import { socket } from "../services/socket";
import type { Room } from "../types/room";

type RoomSocketHandlers = {
  onRoomState: (room: Room) => void;
  onRoomClosed: (message: string) => void;
  onRoomStarted: (matchId: number) => void;
  onRoomError: (message: string) => void;
};

type RoomClosed = {
  roomId: number;
  reason: "HOST_LEFT" | "HOST_LOGOUT";
};

type MatchStarting = {
  roomId: number;
  matchId: number;
};

type RoomError = {
  roomId?: number;
  code: string;
  message: string;
};

export function useRoomSocket(
  roomId: number | null,
  handlers: RoomSocketHandlers,
) {
  const handlersRef = useRef(handlers);

  // Always use the latest callbacks from RoomPage.
  useEffect(() => {
    handlersRef.current = handlers;
  }, [handlers]);

  useEffect(() => {
    if (roomId === null || !Number.isSafeInteger(roomId) || roomId <= 0) {
      return;
    }

    // 1. Subscribe when connected or reconnected.
    function handleConnect() {
      socket.emit("room:subscribe", { roomId });
    }

    // 2. Receive the complete updated room.
    function handleRoomState(room: Room) {
      if (room.roomId !== roomId) return;

      handlersRef.current.onRoomState({
        ...room,
        status: room.status.toLowerCase() as Room["status"],
      });
    }

    // 3. Handle room closure.
    function handleRoomClosed(data: RoomClosed) {
      if (data.roomId !== roomId) return;

      const message =
        data.reason === "HOST_LOGOUT"
          ? "The host signed out. This room is now closed."
          : "The host left. This room is now closed.";

      handlersRef.current.onRoomClosed(message);
    }

    // 4. Handle race start.
    function handleMatchStarting(data: MatchStarting) {
      if (data.roomId !== roomId) return;
      if (!Number.isSafeInteger(data.matchId) || data.matchId <= 0) return;

      handlersRef.current.onRoomStarted(data.matchId);
    }

    // 5. Handle room errors.
    function handleRoomError(data: RoomError) {
      if (data.roomId !== undefined && data.roomId !== roomId) {
        return;
      }

      const messages: Record<string, string> = {
        NOT_MEMBER: "You no longer have access to this room.",
        ROOM_NOT_FOUND: "This room no longer exists.",
        ROOM_CLOSED: "This room has been closed.",
        SUBSCRIBE_FAILED: "Unable to receive room updates. Please try again.",
      };

      handlersRef.current.onRoomError(
        messages[data.code] ?? "Something went wrong with the room.",
      );
    }

    // Register listeners.
    socket.on("connect", handleConnect);
    socket.on("room:state", handleRoomState);
    socket.on("room:closed", handleRoomClosed);
    socket.on("match:starting", handleMatchStarting);
    socket.on("room:error", handleRoomError);

    // The socket might already be connected.
    if (socket.connected) {
      handleConnect();
    }

    // 6. Clean up when leaving RoomPage or changing rooms.
    return () => {
      socket.off("connect", handleConnect);
      socket.off("room:state", handleRoomState);
      socket.off("room:closed", handleRoomClosed);
      socket.off("match:starting", handleMatchStarting);
      socket.off("room:error", handleRoomError);

      if (socket.connected) {
        socket.emit("room:unsubscribe", { roomId });
      }
    };
  }, [roomId]);
}
