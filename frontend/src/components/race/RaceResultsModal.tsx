import { useEffect, useRef } from "react";
import type { RacePlayer } from "../../types/race";
import type { MatchRank } from "../../types/matchSocket";

export default function RaceResultsModal({
  place,
  players,
  onExit,
  selfId,
}: {
  selfId: string;
  place: number;
  players: (RacePlayer & Partial<Pick<MatchRank, "placement" | "outcome">>)[];
  onExit: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const self = players.find((player) => player.id === selfId);
  const placement = self?.placement ?? place;
  const ordinal = ["", "1st", "2nd", "3rd", "4th"][placement];
  const sharedPlacement = players.some(
    (player) => player.id !== selfId && player.placement === self?.placement,
  ) && self?.placement !== undefined;
  let title = `You placed ${ordinal}!`;
  if (self?.outcome === "draw" && placement === 1) {
    title = "Draw!";
  } else if (self?.outcome === "draw" || sharedPlacement) {
    title = `You tied for ${ordinal}!`;
  }
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="race-result-title"
      onCancel={(e) => {
        e.preventDefault();
        onExit();
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh_-_32px)] w-[min(620px,calc(100%_-_32px))] overflow-y-auto rounded-[26px] border border-[#84a98c] bg-[#1d3438] p-6 text-center text-[#cad2c5] [font-family:Inter,Arial,sans-serif] backdrop:bg-[#071619cc]"
    >
      <p className="text-xs tracking-[3px]">TIME IS UP</p>
      <h2
        id="race-result-title"
        className="my-4 text-3xl font-bold text-[#bae4b6]"
      >
        {title}
      </h2>
      <p className="mb-5 text-sm text-[#aeacac]">
        Final results — all {players.length} players
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-[#aeacac]">
            <tr>
              {["Rank", "Player", "WPM", "Accuracy", "Mistakes"].map(
                (label) => (
                  <th key={label} scope="col" className="px-2 py-3 font-medium">
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {players.map((player, index) => (
              <tr
                key={player.id}
                className={
                  player.id === selfId
                    ? "border-t border-[#354f52] bg-[#84a98c26] text-[#bae4b6]"
                    : "border-t border-[#354f52]"
                }
              >
                <td className="px-2 py-4 font-bold">{player.placement ?? index + 1}</td>
                <th scope="row" className="px-2 py-4 font-medium">
                  {player.name}{player.id === selfId && " (You)"}
                </th>
                <td className="px-2 py-4 tabular-nums">{player.wpm}</td>
                <td className="px-2 py-4 tabular-nums">
                  {player.accuracy.toFixed(1)}%
                </td>
                <td className="px-2 py-4 tabular-nums">{player.mistakes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        autoFocus
        onClick={onExit}
        onKeyDown={(e) => {
          if (e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        className="mt-6 min-w-[130px] cursor-pointer rounded-[14px] bg-[#354f52] px-6 py-3 font-bold transition-colors hover:bg-[#466569] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#bae4b6]"
      >
        Exit Race
      </button>
    </dialog>
  );
}
