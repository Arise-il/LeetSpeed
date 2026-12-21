import type { RaceSubmission, RoomSnapshot } from "../types/race";

// Replace this file with your teammate's WebSocket adapter later.
// The UI only depends on these callbacks, not on fetch or socket APIs.
export function connectRace(options: {
  onSnapshot: (room: RoomSnapshot, estimatedServerNow: number) => void;
  onError: (message: string) => void;
  getSubmission: () => RaceSubmission;
}) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setInterval> | undefined;
  let busy = false;
  let closed = false;
  const base = import.meta.env.VITE_RACE_API_URL;

  async function request(path: string, body?: RaceSubmission) {
    if (!base)
      throw new Error("Configure VITE_RACE_API_URL for the test race service.");
    const url = new URL(base.replace(/\/$/, "") + path, window.location.origin);
    if (import.meta.env.PROD && url.origin !== window.location.origin)
      throw new Error("The test race service must use the site origin.");
    const pending = new AbortController();
    const cancel = () => pending.abort();
    controller.signal.addEventListener("abort", cancel, { once: true });
    if (closed) cancel();
    const timeout = setTimeout(cancel, 5000);
    const before = performance.now();
    try {
      const response = await fetch(url, {
        method: "POST",
        signal: pending.signal,
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body ?? {}),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(
          typeof error.message === "string"
            ? error.message
            : `Race API: HTTP ${response.status}`,
        );
      }
      const data: unknown = await response.json();
      if (!isRoom(data))
        throw new Error("Race API returned invalid room data.");
      if (!closed) {
        options.onSnapshot(
          data,
          data.serverNow + (performance.now() - before) / 2,
        );
        options.onError("");
      }
      return data;
    } finally {
      clearTimeout(timeout);
      controller.signal.removeEventListener("abort", cancel);
    }
  }

  void (async () => {
    try {
      const room = await request("/sessions");
      if (closed) return;
      timer = setInterval(() => {
        if (busy || closed) return; // Never pile up requests on a slow connection.
        busy = true;
        void request(
          `/sessions/${encodeURIComponent(room.sessionId)}/progress`,
          options.getSubmission(),
        )
          .then((snapshot) => {
            if (snapshot.phase === "finished") clearInterval(timer);
          })
          .catch((error: unknown) => {
            if (!closed)
              options.onError(
                error instanceof Error
                  ? error.message
                  : "Connection interrupted; retrying…",
              );
          })
          .finally(() => {
            busy = false;
          });
      }, 100);
    } catch (error) {
      if (!closed)
        options.onError(
          error instanceof Error ? error.message : "Could not load room.",
        );
    }
  })();
  return () => {
    closed = true;
    clearInterval(timer);
    controller.abort();
  };
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
function isRoom(value: unknown): value is RoomSnapshot {
  if (
    !object(value) ||
    !object(value.settings) ||
    !Array.isArray(value.players)
  )
    return false;
  const players = value.players;
  const player = (p: unknown) =>
    object(p) &&
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    typeof p.color === "string" &&
    finite(p.skin) &&
    Number.isInteger(p.skin) &&
    p.skin >= 0 &&
    p.skin <= 3 &&
    finite(p.progress) &&
    p.progress >= 0 &&
    p.progress <= 100 &&
    finite(p.wpm) &&
    p.wpm >= 0 &&
    finite(p.accuracy) &&
    p.accuracy >= 0 &&
    p.accuracy <= 100 &&
    finite(p.mistakes) &&
    p.mistakes >= 0 &&
    finite(p.correctCharacters) &&
    p.correctCharacters >= 0 &&
    (p.finishedAt === null || finite(p.finishedAt));
  return (
    typeof value.sessionId === "string" &&
    typeof value.roomId === "string" &&
    typeof value.selfId === "string" &&
    finite(value.serverNow) &&
    finite(value.countdownAt) &&
    finite(value.startAt) &&
    finite(value.endAt) &&
    value.countdownAt <= value.startAt &&
    value.startAt < value.endAt &&
    [
      "waiting",
      "countdown",
      "running",
      "awaiting_results",
      "finished",
    ].includes(String(value.phase)) &&
    finite(value.settings.duration) &&
    value.settings.duration > 0 &&
    typeof value.settings.text === "string" &&
    value.settings.text.length > 0 &&
    [2, 3, 4].includes(Number(value.settings.playerCount)) &&
    value.players.length === value.settings.playerCount &&
    value.players.every(player) &&
    value.players.some((p) => p.id === value.selfId) &&
    new Set(value.players.map((p) => p.id)).size === value.players.length &&
    (value.phase === "finished"
      ? Array.isArray(value.ranking) &&
        value.ranking.length === value.players.length &&
        value.ranking.every(player) &&
        new Set(value.ranking.map((p) => p.id)).size === value.players.length &&
        value.ranking.every((p) =>
          players.some((q: { id: string }) => q.id === p.id),
        )
      : value.ranking === null)
  );
}
