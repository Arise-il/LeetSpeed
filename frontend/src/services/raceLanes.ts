import type { MatchSnapshot } from "../types/matchSocket";

export function raceWpm(characters: number, elapsedMs: number) {
  return elapsedMs > 0 ? Math.round(characters * 12000 / elapsedMs) : 0;
}

export function raceLanes(snapshot: MatchSnapshot, correct: number, elapsedMs: number) {
  const { players, selfId, passage } = snapshot;
  const self = players.find(player => player.id === selfId);
  const opponents = players.filter(player => player.id !== selfId);
  const ordered = self ? [self, ...opponents] : opponents;
  const length = Array.from(passage).length;

  let opponentIndex = 0;
  return ordered.map(player => {
    const isSelf = player.id === selfId;
    const skin = isSelf ? 0 : 1 + opponentIndex++ % 3;
    // Live updates expose opponent progress only. Final WPM comes from the ranking.
    const characters = isSelf ? correct : Math.round(length * player.progress / 100);
    return {
      ...player, isSelf, skin,
      wpm: raceWpm(characters, elapsedMs),
    };
  });
}
