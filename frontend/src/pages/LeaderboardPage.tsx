import { useState } from "react";

type Mode = "15s" | "30s" | "60s";
const modes: Mode[] = ["15s", "30s", "60s"];

export default function LeaderboardPage() {
  const [mode, setMode] = useState<Mode>("15s");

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

    </section>
  );
}
