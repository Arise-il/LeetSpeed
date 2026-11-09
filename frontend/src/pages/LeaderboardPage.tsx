export default function LeaderboardPage() {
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
      </div>

    </section>
  );
}
