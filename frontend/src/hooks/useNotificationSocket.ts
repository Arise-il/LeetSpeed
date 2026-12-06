
import { useEffect } from "react";
import { socket } from "../services/socket";

export function useNotificationSocket(
  enabled: boolean,
  onNotificationUpdated: () => void,
): void {
  useEffect(() => {
    if (!enabled) return;

    // Refresh whenever notifications change.
    socket.on("notification:updated", onNotificationUpdated);

    // Recover updates missed during disconnection.
    socket.on("connect", onNotificationUpdated);

    return () => {
      socket.off("notification:updated", onNotificationUpdated);
      socket.off("connect", onNotificationUpdated);
    };
  }, [enabled, onNotificationUpdated]);
}

