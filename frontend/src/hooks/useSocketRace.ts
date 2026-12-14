import { useEffect, useRef, useState } from "react";
import type { RaceViewState } from "../pages/RacePage";
import { raceAssets } from "../services/raceAssets";
import { getMatchDetails } from "../services/matchmakingApi";
import { socket } from "../services/socket";
import { useAuth } from "../context/AuthContext";
import type {
  MatchInput, MatchProgressAck, MatchProgressBatch, MatchRank, MatchSnapshot,
  MatchSocketError, RaceAction,
} from "../types/matchSocket";

const emptyInput: MatchInput = { typed: "", correctAttempts: 0, mistakes: 0 };
const colors = ["#bae4b6", "#999ce7", "#eeee72", "#d8817d"];

function raceAccuracy(input: MatchInput) {
  const attempts = input.correctAttempts + input.mistakes;
  return attempts ? input.correctAttempts / attempts * 100 : 0;
}

function raceWpm(characters: number, elapsedMs: number) {
  return elapsedMs > 0 ? Math.round(characters * 12000 / elapsedMs) : 0;
}

function applyActions(input: MatchInput, text: string, actions: RaceAction[]): MatchInput {
  let { typed, correctAttempts, mistakes } = input;
  for (const action of actions) {
    if (typed === text) break;
    if (action.kind === "deleteWord") {
      const start = typed.search(/\S+\s*$/);
      typed = start < 0 ? "" : typed.slice(0, start);
    } else if (action.kind === "deleteCharacter") {
      typed = typed.slice(0, -1);
    } else if (!text.startsWith(typed)) {
      mistakes++;
    } else {
      if (action.character === text[typed.length]) correctAttempts++;
      else mistakes++;
      typed += action.character;
    }
  }
  return { typed, correctAttempts, mistakes };
}

function matchResultPlayers(ranking: MatchRank[], selfId: number, names: Map<number, string>) {
  return [...ranking].sort((a, b) => a.placement - b.placement).map(row => ({
    ...row, id: String(row.id), name: names.get(row.id) ?? (row.id === selfId ? "You" : `Player ${row.id}`),
    ...raceAssets(0), color: colors[0], correctCharacters: 0, finishedAt: null,
  }));
}

export function useSocketRace(sessionId: number): RaceViewState & {
  aborted: boolean;
  roomId: number | null | undefined;
  leaveRace: () => void;
} {
  const { refreshUser } = useAuth();
  const [avatars, setAvatars] = useState(new Map<number, string | null>());

  useEffect(() => {
    const controller = new AbortController();
    getMatchDetails(sessionId, controller.signal)
      .then(({ players }) => {
        if (!controller.signal.aborted) {
          setAvatars(new Map(players.map(player => [player.id, player.avatarUrl])));
        }
      })
      .catch(() => {
        // Keep racing with initials if match details are unavailable.
      });
    return () => controller.abort();
  }, [sessionId]);

  const [view, setView] = useState<{
    snapshot: MatchSnapshot | null; input: MatchInput; now: number; error: string; ready: boolean;
  }>({ snapshot: null, input: emptyInput, now: 0, error: "", ready: false });
  const controls = useRef({ retry() {}, changeText(_value: string, _deleteWord?: boolean) {}, leaveRace() {} });

  useEffect(() => {
    let snapshot: MatchSnapshot | null = null;
    let input = emptyInput;
    let pending: RaceAction[] = [];
    let outstanding: MatchProgressBatch | undefined;
    let sequence = 0;
    let ready = false;
    let sending = false;
    let started = false;
    let finished = false;
    let completionElapsed: number | undefined;
    let epoch = 0;
    let offset = 0;
    let lastProgressSentAt = -Infinity;
    let error = "";
    let syncDeadline: number | undefined;
    let profileRefreshRequested = false;
    const now = () => performance.now() + offset;
    const publish = () => setView({ snapshot, input, now: now(), error, ready });

    function refreshRatingAfterResults() {
      // Only Quick Races (roomId === null) are rated.
      if (!snapshot || snapshot.phase !== "finished" ||
          snapshot.roomId !== null || profileRefreshRequested) return;

      profileRefreshRequested = true;
      void refreshUser().catch((error) => {
        // Allow a later finished snapshot to retry if the request failed.
        profileRefreshRequested = false;
        console.warn("Could not refresh the rating after the race:", error);
      });
    }

    function sync() {
      if (!socket.connected) {
        error = "Waiting for the race connection…";
        publish();
        return;
      }
      epoch++;
      sending = false;
      ready = false;
      error = "";
      syncDeadline = performance.now() + 5000;
      socket.emit("match:sync", { sessionId });
      publish();
    }

    function onSnapshot(next: MatchSnapshot) {
      if (next.sessionId !== sessionId) return;
      syncDeadline = undefined;
      snapshot = next;
      offset = next.serverNow - performance.now();
      ready = next.phase === "countdown" || next.phase === "running";
      sequence = next.selfInput.lastProcessedSequence;
      if (!ready || (outstanding && outstanding.sequence <= sequence)) outstanding = undefined;
      if (!ready) pending = [];
      input = applyActions(next.selfInput, next.passage, [...(outstanding?.actions ?? []), ...pending]);
      started = next.players.some(player => player.id === next.selfId && player.hasStarted);
      error = "";
      publish();
      refreshRatingAfterResults();
    }

    function onState(update: { sessionId: number; players: { id: number; progress: number }[] }) {
      if (!snapshot || update.sessionId !== sessionId ||
          snapshot.phase === "finished" || snapshot.phase === "aborted") return;
      const progress = new Map(update.players.map(player => [player.id, player.progress]));
      snapshot = { ...snapshot, players: snapshot.players.map(player => ({
        ...player, progress: progress.get(player.id) ?? player.progress,
      })) };
      publish();
    }

    function onResults(update: { sessionId: number; ranking: MatchRank[] }) {
      if (!snapshot || update.sessionId !== sessionId || snapshot.phase === "aborted") return;
      snapshot = { ...snapshot, phase: "finished", ranking: update.ranking };
      ready = false;
      error = "";
      publish();
      refreshRatingAfterResults();
    }

    function onError(message: MatchSocketError) {
      if (message.sessionId != null && message.sessionId !== sessionId) return;
      syncDeadline = undefined;
      error = message.message;
      publish();
    }

    function onDisconnect() {
      epoch++;
      ready = false;
      sending = false;
      syncDeadline = undefined;
      error = snapshot?.phase === "finished" || snapshot?.phase === "aborted"
        ? "" : "Connection lost. Reconnecting…";
      publish();
    }

    function acknowledgeStart(time: number) {
      if (started) return;
      started = true;
      socket.emit("race:started", { sessionId, observedStartAt: Math.round(time) });
    }

    function tick() {
      if (syncDeadline !== undefined && performance.now() >= syncDeadline) {
        syncDeadline = undefined;
        error = "The race server did not respond. Try syncing again.";
      }
      if (ready && snapshot && socket.connected) {
        const time = now();
        if (time >= snapshot.startAt && time < snapshot.endAt) acknowledgeStart(time);
        if (!sending && time < snapshot.endAt) sendProgress(snapshot.passage);
        if (!finished && !pending.length && !outstanding && input.typed === snapshot.passage) {
          finished = true;
          socket.emit("race:finish", {
            sessionId,
            progress: 100,
            wpm: raceWpm(input.typed.length, completionElapsed ?? (Math.min(time, snapshot.endAt) - snapshot.startAt)),
            accuracy: raceAccuracy(input),
            mistakes: input.mistakes,
          });
        }
      }
      publish();
    }

    function sendProgress(passage: string) {
      if (performance.now() - lastProgressSentAt < 100) return;
      if (!outstanding && pending.length) {
        outstanding = { sessionId, sequence: sequence + 1, actions: pending };
        pending = [];
      }
      if (!outstanding) return;
      const batch = outstanding;
      const sentEpoch = epoch;
      sending = true;
      lastProgressSentAt = performance.now();
      socket.timeout(2000).emit("race:progress", batch, (failure: Error | null, ack?: MatchProgressAck | MatchSocketError) => {
        if (epoch !== sentEpoch || !ready) return;
        sending = false;
        if (failure || !ack) return; // The next tick retries the exact same sequence.
        if (!ack.ok) {
          if (ack.code === "SEQUENCE_GAP") {
            pending = [...batch.actions, ...pending];
            outstanding = undefined;
            sync();
          } else {
            outstanding = undefined;
            pending = [];
            onError(ack);
          }
          return;
        }
        if (ack.sessionId !== sessionId || ack.lastProcessedSequence < batch.sequence) return;
        sequence = ack.lastProcessedSequence;
        outstanding = undefined;
        input = applyActions(ack, passage, pending);
        if (input.typed !== passage) completionElapsed = undefined;
        error = "";
        publish();
      });
    }

    function changeText(value: string, deleteWord?: boolean) {
      const time = now();
      if (!ready || !snapshot || time < snapshot.startAt || time >= snapshot.endAt) return;
      acknowledgeStart(time);
      const previous = input.typed;
      let actions: RaceAction[];
      if (deleteWord) {
        if (value === previous) return;
        actions = [{ kind: "deleteWord" }];
      } else if (previous.startsWith(value) && value.length < previous.length) {
        actions = Array.from({ length: previous.length - value.length }, () => ({ kind: "deleteCharacter" }));
      } else if (value.startsWith(previous) && value.length > previous.length) {
        actions = value.slice(previous.length).split("").map(character => ({ kind: "type", character }));
      } else {
        return;
      }
      input = applyActions(input, snapshot.passage, actions);
      if (input.typed === snapshot.passage) completionElapsed = time - snapshot.startAt;
      pending.push(...actions);
      publish();
    }

    function leaveRace() {
      if (!snapshot || (snapshot.phase !== "countdown" && snapshot.phase !== "running") || now() >= snapshot.endAt) return;
      socket.emit("race:leave", { sessionId, playerId: snapshot.selfId });
    }

    controls.current = { retry: sync, changeText, leaveRace };
    socket.on("connect", sync);
    socket.on("disconnect", onDisconnect);
    socket.on("match:snapshot", onSnapshot);
    socket.on("match:error", onError);
    socket.on("race:error", onError);
    socket.on("race:state", onState);
    socket.on("race:results", onResults);
    sync();
    const timer = window.setInterval(tick, 100);
    return () => {
      epoch++;
      window.clearInterval(timer);
      socket.off("connect", sync);
      socket.off("disconnect", onDisconnect);
      socket.off("match:snapshot", onSnapshot);
      socket.off("match:error", onError);
      socket.off("race:error", onError);
      socket.off("race:state", onState);
      socket.off("race:results", onResults);
    };
  }, [sessionId, refreshUser]);

  const { snapshot, input, now, error, ready } = view;
  const text = snapshot?.passage ?? "";
  const start = snapshot?.startAt ?? Infinity;
  const end = snapshot?.endAt ?? Infinity;
  const started = now >= start;
  const aborted = snapshot?.phase === "aborted";
  const ended = now >= end || snapshot?.phase === "finished" || aborted;
  const remaining = Math.max(0, end - now) / 1000;
  const blocked = !text.startsWith(input.typed);
  const correct = input.typed.length - Number(blocked);
  const accuracy = raceAccuracy(input);
  const elapsed = Math.min(now, end) - start;
  const players = (snapshot?.players ?? []).map((player, index) => {
    const isSelf = player.id === snapshot?.selfId;
    const skin = isSelf ? 0 : 1 + index % 3;
    return {
      ...raceAssets(skin), id: String(player.id), name: player.name, color: colors[skin],
      avatarUrl: avatars.get(player.id),
      progress: isSelf && text ? correct / text.length * 100 : player.progress,
      correctCharacters: isSelf ? correct : 0, finishedAt: null,
      wpm: isSelf ? raceWpm(correct, elapsed) : 0,
      accuracy: isSelf ? accuracy : 0, mistakes: isSelf ? input.mistakes : 0,
    };
  });
  const selfId = String(snapshot?.selfId);
  const ranked = snapshot?.ranking ? matchResultPlayers(snapshot.ranking, snapshot.selfId,
    new Map(snapshot.players.map(player => [player.id, player.name]))) : [];
  const textComplete = !!text && text === input.typed;

  return {
    roomId: snapshot?.roomId,
    room: snapshot && text ? { selfId, settings: { text } } : null,
    error, retry: () => controls.current.retry(),
    changeText: (value, deleteWord) => controls.current.changeText(value, deleteWord),
    leaveRace: () => controls.current.leaveRace(),
    waiting: false, started, ended, aborted, remaining,
    countdown: !started && Number.isFinite(start) ? Math.ceil((start - now) / 1000) : null,
    inputLocked: !ready || textComplete, typed: input.typed, blocked, textComplete,
    players, self: players.find(player => player.id === selfId), accuracy, mistakes: input.mistakes,
    ranked, resultsReady: ranked.length > 0, place: ranked.findIndex(player => player.id === selfId) + 1,
  };
}
