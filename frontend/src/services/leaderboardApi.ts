import type { Leaderboard, Mode } from "../types/leaderboard";
const endpoint = import.meta.env.VITE_LEADERBOARD_API_URL;

export async function fetchLeaderboard(mode: Mode, signal?: AbortSignal): Promise<Leaderboard> {
  if (!endpoint) throw new Error("Set VITE_LEADERBOARD_API_URL in .env.local and restart Vite.");
  const url = new URL(endpoint, window.location.origin);
  url.searchParams.set("mode", mode);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  if (signal?.aborted) cancel();
  let timedOut = false;
  const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 10000);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`Leaderboard API returned HTTP ${response.status}.`);
    const data: unknown = await response.json();
    if (!isLeaderboard(data, mode)) throw new Error("Leaderboard API returned invalid data.");
    return data;
  } catch (error) {
    if (timedOut) throw new Error("Leaderboard request timed out. Please retry.");
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", cancel);
  }
}
function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function isLeaderboard(value: unknown, mode: Mode): value is Leaderboard {
  if (!isObject(value) || value.mode !== mode || !Array.isArray(value.players)) return false;
  const ids = new Set<number>();
  let previousRank = 0;
  return value.players.every(player => {
    if (!isObject(player) || typeof player.id !== "number" || !Number.isSafeInteger(player.id) || ids.has(player.id) ||
      typeof player.rank !== "number" || !Number.isSafeInteger(player.rank) || player.rank < 1 || player.rank < previousRank ||
      typeof player.name !== "string" || !player.name.trim() ||
      typeof player.wpm !== "number" || !Number.isFinite(player.wpm) || player.wpm < 0 ||
      typeof player.accuracy !== "number" || !Number.isFinite(player.accuracy) || player.accuracy < 0 || player.accuracy > 100) return false;
    ids.add(player.id);
    previousRank = player.rank;
    return true;
  });
}
