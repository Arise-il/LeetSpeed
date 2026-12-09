import { useEffect, useRef, useState } from "react";
import { connectRace } from "../services/raceTransport";
import { raceAssets } from "../services/raceAssets";
import type { RacePlayer, RaceSubmission, RoomSnapshot } from "../types/race";

export function useRace() {
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [typed, setTyped] = useState("");
  const [now, setNow] = useState(0);
  const latest = useRef<RoomSnapshot | null>(null);
  const anchor = useRef({ server: 0, local: 0 });
  const input = useRef<RaceSubmission>({ sequence: 0, typed: "", total: 0, mistakes: 0, finishedAt: null, final: false });
  const serverNow = () => anchor.current.server + performance.now() - anchor.current.local;

  useEffect(() => {
    input.current = { sequence: 0, typed: "", total: 0, mistakes: 0, finishedAt: null, final: false };
    latest.current = null;
    setRoom(null); setTyped(""); setError("");
    const disconnect = connectRace({
      onSnapshot(snapshot, estimatedNow) {
        // Clock estimate uses the initial response and a monotonic browser clock.
        if (!latest.current) anchor.current = { server: estimatedNow, local: performance.now() };
        latest.current = snapshot;
        setRoom(snapshot);
        setNow(serverNow());
      },
      onError: setError,
      getSubmission() {
        const snapshot = latest.current;
        return { ...input.current, sequence: ++input.current.sequence,
          final: !!snapshot && serverNow() >= snapshot.endAt };
      },
    });
    const clock = window.setInterval(() => { if (latest.current) setNow(serverNow()); }, 100);
    return () => { disconnect(); clearInterval(clock); };
  }, [retry]);

  function changeText(value: string) {
    const snapshot = latest.current;
    if (!snapshot) return;
    const time = serverNow();
    if (time < snapshot.startAt || time >= snapshot.endAt || snapshot.phase === "finished") return;
    const previous = input.current.typed;
    const deleting = value.length < previous.length && previous.startsWith(value);
    const inserting = value.length > previous.length && value.startsWith(previous);
    if (!deleting && !inserting) return;

    const text = snapshot.settings.text;
    let next = deleting ? value : previous;
    let blocked = !text.startsWith(next);
    if (inserting) {
      for (let i = previous.length; i < value.length; i++) {
        if (!blocked && next.length === text.length) break;
        input.current.total++;
        if (blocked) {
          input.current.mistakes++;
          continue;
        }
        blocked = value[i] !== text[next.length];
        next += value[i];
        if (blocked) input.current.mistakes++;
      }
    }
    input.current.typed = next;
    input.current.finishedAt = next === text ? (input.current.finishedAt ?? (time - snapshot.startAt) / 1000) : null;
    setTyped(next);
    setNow(time);
  }

  const elapsed = room ? Math.max(0, Math.min(room.settings.duration, (now - room.startAt) / 1000)) : 0;
  const ended = !!room && (now >= room.endAt || room.phase === "finished");
  const started = !!room && now >= room.startAt;
  const waiting = !!room && now < room.countdownAt;
  const countdown = room && !waiting && !started ? Math.max(0, Math.ceil((room.startAt - now) / 1000) - 1) : null;
  const accuracy = input.current.total ? (input.current.total - input.current.mistakes) / input.current.total * 100 : 100;
  const blocked = !!room && !room.settings.text.startsWith(typed);
  const decorate = (p: RoomSnapshot["players"][number]): RacePlayer => ({ ...p, ...raceAssets(p.skin) });
  const players = (room?.players ?? []).map(p => {
    const display = decorate(p);
    if (p.id !== room?.selfId) return display;
    // Your own lane reacts immediately; opponents only move when a snapshot arrives.
    const correct = typed.length - Number(blocked);
    return { ...display, progress: correct / room.settings.text.length * 100,
      correctCharacters: correct, accuracy, mistakes: input.current.mistakes,
      wpm: elapsed > 0 ? Math.round(correct * 12 / elapsed) : 0, finishedAt: input.current.finishedAt };
  });
  const ranked = (room?.ranking ?? []).map(decorate);
  return { room, error, retry: () => setRetry(n => n + 1), typed, changeText, players, ranked,
    self: players.find(p => p.id === room?.selfId), countdown, started, ended, waiting, elapsed,
    remaining: room ? Math.max(0, room.settings.duration - elapsed) : 0,
    place: ranked.findIndex(p => p.id === room?.selfId) + 1,
    resultsReady: room?.phase === "finished" && ranked.length > 0,
    blocked, textComplete: !!room && typed === room.settings.text,
    mistakes: input.current.mistakes, accuracy };
}
