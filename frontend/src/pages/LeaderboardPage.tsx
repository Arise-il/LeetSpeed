import { useEffect, useState } from "react";
import trophyIcon from "../assets/leaderboard/trophy.svg";
import goldIcon from "../assets/leaderboard/gold.svg";
import silverIcon from "../assets/leaderboard/silver.svg";
import bronzeIcon from "../assets/leaderboard/bronze.svg";

import { fetchLeaderboard } from "../services/leaderboardApi";
import type { Leaderboard, Mode } from "../types/leaderboard";

const modes: Mode[] = ["15s", "30s", "60s"];
const podiumColors = ["#D4AF37", "#C0C0C0", "#CD7F32"];

// Trophy images and rank colors for first, second, and third place
const podium = [
  { image: goldIcon, color: "#D4AF37" },
  { image: silverIcon, color: "#C0C0C0" },
  { image: bronzeIcon, color: "#CD7F32" },
];

export default function LeaderboardPage() {
  // Changing the selected mode displays its corresponding player list.
  const [mode, setMode] = useState<Mode>("15s");
  const [result, setResult] = useState<Leaderboard | null>(null);
  const [failure, setFailure] = useState<{ mode: Mode; message: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const error = failure?.mode === mode ? failure.message : "";
  const loading = result?.mode !== mode && !error;
  const players = result?.mode === mode ? result.players : [];

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setFailure(null);
    fetchLeaderboard(mode, controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult(data);
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setFailure({ mode, message: error instanceof Error ? error.message : "Could not load leaderboard." });
    });
    return () => controller.abort();
  }, [mode, retry]);

  return (
    // Fill the space provided by MainLayout and leave 10px above the footer.
    <section
      aria-labelledby="leaderboard-title"
      className="flex min-h-0 w-full flex-1 flex-col items-center px-4 pb-[10px] pt-3 text-[#CAD2C5]"
    >
      {/* Page heading and controls remain outside the scrollable table */}
      <div className="flex shrink-0 flex-col items-center text-center">
        <h1
          id="leaderboard-title"
          className="text-center text-[clamp(2rem,4vw,3.5rem)] font-semibold leading-tight"
        >
          Leader<span className="text-[#84A98C]/60">board</span>
        </h1>

        <p className="mt-2 max-w-[480px] text-center text-sm text-[#898989] sm:text-base">
          See the fastest typists and compare results.
        </p>

        {/* Duration selector: highlight and announce the selected mode */}
        <div
          role="group"
          aria-label="Leaderboard duration"
          className="
            mt-4 flex h-9 w-full max-w-[240px] shrink-0
            rounded-xl border border-[#354F52] bg-[#1D3438]
            sm:h-10 sm:max-w-[280px]
          "
        >
          {modes.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={mode === item}
              onClick={() => { if (item !== mode) { setResult(null); setFailure(null); setMode(item); } }}
              className={`flex-1 rounded-[13px] text-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A9C7A6] ${
                mode === item
                  ? "bg-[#A9C7A6] text-[#0E181B]"
                  : "text-[#CAD2C5] hover:bg-white/5"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* Rounded panel expands into the remaining available height */}
      <div className="mt-4 flex min-h-0 w-full max-w-[1366px] flex-1 flex-col rounded-[24px] border border-[#354F52] bg-[#1D3438] p-3 sm:p-5">
        {/* Panel title stays visible while the player list scrolls */}
        <div className="flex shrink-0 items-center gap-3 border-b border-[#354F52] pb-3">
          <img
            src={trophyIcon}
            alt=""
            className="h-10 w-11 shrink-0 object-contain sm:h-12 sm:w-14"
          />

          <div>
            <h2 className="text-base font-normal sm:text-xl lg:text-2xl">
              Global Leaderboard
            </h2>
            <p className="text-xs text-[#898989] sm:text-sm">
              Top typists · {mode}
            </p>
          </div>
        </div>

        {/* Scroll vertically through players and horizontally on narrow screens.
            Changing the key resets the scroll position when the mode changes. */}
        <div
          key={mode}
          role="region"
          aria-label={`${mode} leaderboard results`}
          aria-busy={loading}
          tabIndex={0}
          className="isolate mt-2 min-h-0 w-full flex-1 overflow-auto"
          style={{
            scrollbarWidth: "thin",
            scrollbarColor: "#A9C7A6 #1D3438",
          }}
        >
          <table className="w-full min-w-[540px] table-fixed border-separate border-spacing-0">
            {/* Describe the table for screen readers */}
            <caption className="sr-only">
              {mode} leaderboard — {players.length} players
            </caption>

            {/* Keep column widths consistent across the header and player rows */}
            <colgroup>
              <col className="w-[15%]" />
              <col className="w-[34%]" />
              <col className="w-[19%]" />
              <col className="w-[18%]" />
              <col className="w-[14%]" />
            </colgroup>

            {/* Individual header cells stay above the rows during scrolling */}
            <thead>
              <tr>
                {["#", "Player", "WPM", "Accuracy", "Mode"].map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className={`sticky top-0 z-20 h-11 bg-[#1D3438] px-2 text-xs font-medium text-[#898989] shadow-[0_-2px_0_0_#1D3438] sm:px-3 sm:text-sm lg:text-base ${
                    label === "Player" ? "text-left" : "text-center"
                    }`}
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>

            {/* Player results for the selected duration */}
            <tbody>
              {(loading || error || players.length === 0) && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-[#CAD2C5]">
                  <p role={error ? "alert" : "status"}>{error || (loading ? "Loading leaderboard…" : "No scores yet for this mode.")}</p>
                  {error && <button type="button" className="mt-4 rounded-xl bg-[#A9C7A6] px-5 py-2 text-[#14282C]" onClick={() => { setFailure(null); setRetry(value => value + 1); }}>Retry</button>}
                </td></tr>
              )}
              {players.map((player) => {
                // Only the first three entries have a trophy and colored outline.
                const medal = podium[player.rank - 1];
                const outlineColor = podiumColors[player.rank - 1];

                return (
                  <tr
                    key={player.id}
                    className={`relative z-0 h-11 text-center text-sm text-[#BAB4B4] lg:h-[50px] lg:text-base ${
                      player.rank <= 3
                        ? "after:pointer-events-none after:absolute after:inset-0 after:rounded-lg after:border after:border-[var(--rank-color)] after:content-['']"
                        : ""
                    }`}
                    style={{ "--rank-color": outlineColor } as React.CSSProperties}
                  >
                    {/* Rank number and optional podium trophy */}
                    <td
                      className={`px-3 ${
                        medal ? "" : "border-b border-[#354F52]"
                      }`}
                    >
                      <span
                        className="flex items-center justify-center"
                        style={{ color: medal?.color ?? "#898989" }}
                      >
                        {medal && (
                          <img
                            src={medal.image}
                            alt=""
                            width={52}
                            height={39}
                            className="h-[39px] w-[52px] shrink-0 object-contain"
                          />
                        )}
                        {player.rank}
                      </span>
                    </td>

                    {/* Player name identifies the row */}
                    <th
                      scope="row"
                      className={`px-3 text-left text-base font-bold text-[#CAD2C5] sm:text-lg ${
                        medal ? "" : "border-b border-[#354F52]"
                      }`}
                    >
                      {player.name}
                    </th>

                    {/* Typing speed in words per minute */}
                    <td
                      className={`px-3 font-bold tabular-nums ${
                        medal ? "" : "border-b border-[#354F52]"
                      }`}
                    >
                      {player.wpm}
                    </td>

                    {/* Accuracy displayed with one decimal place */}
                    <td
                      className={`px-3 tabular-nums ${
                        medal ? "" : "border-b border-[#354F52]"
                      }`}
                    >
                      {player.accuracy.toFixed(1)}%
                    </td>

                    {/* Duration associated with these results */}
                    <td
                      className={`px-3 font-bold ${
                        medal ? "" : "border-b border-[#354F52]"
                      }`}
                    >
                      {mode}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}