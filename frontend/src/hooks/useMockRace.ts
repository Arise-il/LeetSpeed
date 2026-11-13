import { useEffect, useRef, useState } from "react";
import { mockPlayers } from "../mockData/raceMockData";
import type { RacePlayer, RaceSettings } from "../types/race";

// Local simulation only. Replace this hook's opponents and start signal with
// server events later. Mount with a new key when loading a different race.
export function useMockRace(settings: RaceSettings) {
  const { duration, playerCount, text } = settings;
  const [countdown, setCountdown] = useState<number | null>(3);
  const [typed, setTyped] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [ownFinish, setOwnFinish] = useState<number | null>(null);
  const [attempts, setAttempts] = useState({ total: 0, mistakes: 0 });
  const clock = useRef<number | null>(null);
  const current = useRef("");
  const endedRef = useRef(false);

  // Display 3, 2, 1, 0 for one second each, then start everyone together.
  useEffect(() => {
    if (countdown === null) return;

    const timeout = window.setTimeout(() => {
      if (countdown > 0) {
        setCountdown(countdown - 1);
      } else {
        clock.current = performance.now();
        setCountdown(null);
        setStarted(true);
      }
    }, 1000);

    return () => window.clearTimeout(timeout);
  }, [countdown]);

  function changeText(value: string) {
    if (!started || endedRef.current) return;
    const now = performance.now();
    // Check the real deadline even when a timer callback is delayed.
    if (clock.current !== null && now - clock.current >= duration * 1000) {
      endedRef.current = true;
      setElapsed(duration);
      setEnded(true);
      return;
    }
    const previous = current.current;
    const deleting = value.length < previous.length && previous.startsWith(value);
    const inserting = value.length > previous.length && value.startsWith(previous);
    if ((!deleting && !inserting) || value.length > text.length) return;

    if (inserting) {
      // Count every incorrect inserted character, including spaces/punctuation.
      // Wrong characters do NOT prevent typing the following characters.
      const added = value.slice(previous.length);
      let mistakes = 0;
      for (let i = 0; i < added.length; i++) {
        if (added[i] !== text[previous.length + i]) mistakes++;
      }
      setAttempts(a => ({ total: a.total + added.length, mistakes: a.mistakes + mistakes }));
    }
    const seconds = clock.current === null ? 0 : Math.min(duration, (now - clock.current) / 1000);
    setElapsed(seconds);
    current.current = value;
    setTyped(value);
    setOwnFinish(value.length === text.length ? seconds : null);
  }

  useEffect(() => {
    if (!started || ended) return;
    const id = window.setInterval(() => {
      const seconds = Math.min(duration, (performance.now() - clock.current!) / 1000);
      setElapsed(seconds);
      if (seconds >= duration) {
        endedRef.current = true;
        setEnded(true);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [started, ended, duration]);

  let correctCharacters = 0;
  for (let i = 0; i < typed.length; i++) {
    if (typed[i] === text[i]) correctCharacters++;
  }
  const accuracy = attempts.total ? (attempts.total - attempts.mistakes) / attempts.total * 100 : 100;
  const players: RacePlayer[] = mockPlayers.slice(0, playerCount).map((p, index) => {
    if (index === 0) {
      return { ...p, progress: typed.length / text.length * 100,
        correctCharacters, accuracy, mistakes: attempts.mistakes,
        wpm: elapsed > 0 ? Math.round(correctCharacters * 12 / elapsed) : 0,
        finishedAt: ownFinish };
    }
    // Each mock opponent makes deterministic occasional mistakes.
    const count = Math.min(text.length, Math.floor(p.wpm * elapsed / 12));
    const mistakes = Math.floor(count / (index === 1 ? 45 : index === 2 ? 30 : 20));
    const correct = count - mistakes;
    return { ...p, progress: count / text.length * 100, correctCharacters: correct,
      accuracy: count ? correct / count * 100 : 100, mistakes,
      wpm: elapsed > 0 ? Math.round(correct * 12 / elapsed) : 0,
      finishedAt: count === text.length ? text.length * 12 / p.wpm : null };
  });

  // Most correct characters wins. Accuracy, finish time, then ID break ties.
  const ranked = [...players].sort((a, b) => {
    const score = b.correctCharacters - a.correctCharacters || b.accuracy - a.accuracy;
    if (score) return score;
    const aTime = a.finishedAt ?? Infinity, bTime = b.finishedAt ?? Infinity;
    if (aTime !== bTime) return aTime - bTime;
    return a.id.localeCompare(b.id);
  });
  return { countdown, typed, changeText, started, ended, elapsed,
    remaining: Math.max(0, duration - elapsed), players, ranked,
    place: ranked.findIndex(p => p.id === "you") + 1,
    textComplete: typed.length === text.length,
    mistakes: attempts.mistakes, accuracy };
}