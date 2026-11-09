import { useState } from "react";
import trophyIcon from "../assets/leaderboard/trophy.svg";
import goldIcon from "../assets/leaderboard/gold.svg";
import silverIcon from "../assets/leaderboard/silver.svg";
import bronzeIcon from "../assets/leaderboard/bronze.svg";

type Mode = "15s" | "30s" | "60s";
type Player = { id: number; name: string; wpm: number; accuracy: number };

const modes: Mode[] = ["15s", "30s", "60s"];
const speeds = [212, 210, 208, 200, 192, 180, 179, 160, 130, 128, 125, 121, 118, 114, 110, 106, 102, 98, 94, 89];
const accuracies = [99.9, 99.2, 99, 97.5, 95.1, 94.9, 93.8, 92.1, 90.9, 98.4, 97.2, 96.8, 99.1, 95.5, 94.6, 97.9, 96.3, 93.7, 92.8, 95];

const podiumColors = ["#D4AF37", "#C0C0C0", "#CD7F32"];

// Local mock data: 20 results for each duration. No API needed.
function createPlayers(penalty: number): Player[] {
  return speeds.map((wpm, index) => ({
    id: index + 1,
    name: `name ${index + 1}`,
    wpm: wpm - penalty,
    accuracy: accuracies[index] ?? 100,
  }));
}

const leaderboardData: Record<Mode, Player[]> = {
  "15s": createPlayers(0),
  "30s": createPlayers(12),
  "60s": createPlayers(24),
};

const podium = [
  { image: goldIcon, color: "#D4AF37" },
  { image: silverIcon, color: "#C0C0C0" },
  { image: bronzeIcon, color: "#CD7F32" },
];


export default function LeaderboardPage() {
  const [mode, setMode] = useState<Mode>("15s");
  const players = leaderboardData[mode];

  return (
    <section
      aria-labelledby="leaderboard-title"
      className="flex min-h-0 w-full flex-1 flex-col items-center px-4 pb-[10px] pt-3 text-[#CAD2C5]"
    >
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

        <div
          role="group"
          aria-label="Leaderboard duration"
          className="
            mt-4 flex h-9 w-full max-w-[240px] shrink-0
            rounded-xl border border-[#354F52] bg-[#1D3438]
            sm:h-10 sm:max-w-[280px]
          "
        >{modes.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={mode === item}
              onClick={() => setMode(item)}
              className={`flex-1 rounded-[13px] text-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A9C7A6] ${
                mode === item ? "bg-[#A9C7A6] text-[#0E181B]" : "text-[#CAD2C5] hover:bg-white/5"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      
      <div className="mt-4 flex min-h-0 w-full max-w-[1366px] flex-1 flex-col rounded-[24px] border border-[#354F52] bg-[#1D3438] p-3 sm:p-5">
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
              top 100 typists
            </p>
          </div>
        </div>

        <div
          key={mode}
          role="region"
          aria-label={`${mode} leaderboard results`}
          tabIndex={0}
          className="mt-2 min-h-0 w-full flex-1 overflow-auto"
          style={{
            scrollbarWidth: "thin",
            scrollbarColor: "#A9C7A6 #1D3438",
          }}
        >
        <table className="w-full min-w-[540px] table-fixed border-separate border-spacing-0">
            <caption className="sr-only">{mode} leaderboard — {players.length} mock players</caption>
            <colgroup>
              <col className="w-[15%]" /><col className="w-[34%]" />
              <col className="w-[19%]" /><col className="w-[18%]" /><col className="w-[14%]" />
            </colgroup>
            <thead>
            <tr>
              {["#", "Player", "WPM", "Accuracy", "Mode"].map((label) => (
                <th
                  key={label}
                  scope="col"
                  className={`sticky top-0 z-20 h-11 bg-[#1D3438] px-2 text-xs font-medium text-[#898989] sm:px-3 sm:text-sm lg:text-base ${
                    label === "Player" ? "text-left" : "text-center"
                  }`}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
            <tbody>
              {players.map((player, index) => {
                const medal = podium[index];
                const podiumColors = ["#D4AF37", "#C0C0C0", "#CD7F32"];
                const outlineColor = podiumColors[index];

                return (
                  <tr
                    key={player.id}
                    className={`relative h-11 text-center text-sm text-[#BAB4B4] lg:h-[50px] lg:text-base ${
                    index < 3
                      ? "after:pointer-events-none after:absolute after:inset-0 after:rounded-lg after:border after:border-[var(--rank-color)] after:content-['']"
                      : ""
                  }`}
                  style={{
                    "--rank-color": outlineColor,
                  } as React.CSSProperties}
                  >
                    <td className={`px-3 ${medal ? '' : 'border-b border-[#354F52]'}`}>
                      <span className="flex items-center justify-center" style={{ color: medal?.color ?? '#898989' }}>
                        {medal && <img src={medal.image} alt="" width={52} height={39} className="h-[39px] w-[52px] shrink-0 object-contain" />}
                        {index + 1}
                      </span>
                    </td>
                    <th scope="row" className={`px-3 text-left text-base font-bold text-[#CAD2C5] sm:text-lg ${medal ? '' : 'border-b border-[#354F52]'}`}>{player.name}</th>
                    <td className={`px-3 font-bold tabular-nums ${medal ? '' : 'border-b border-[#354F52]'}`}>{player.wpm}</td>
                    <td className={`px-3 tabular-nums ${medal ? '' : 'border-b border-[#354F52]'}`}>{player.accuracy.toFixed(1)}%</td>
                    <td className={`px-3 font-bold ${medal ? '' : 'border-b border-[#354F52]'}`}>{mode}</td>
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
