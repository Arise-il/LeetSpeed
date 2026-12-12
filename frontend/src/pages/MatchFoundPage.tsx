
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Swords, Trophy } from "lucide-react";

import { useAuth } from "../context/AuthContext";
import UserAvatar from "../components/ui/UserAvatar";
import type { MatchmakingMatched } from "../types/matchmaking";

type MatchFoundState = MatchmakingMatched & {
  presentationEndsAt?: number;
};

const PRESENTATION_DURATION_MS = 3000;
const RING_CIRCUMFERENCE = 2 * Math.PI * 46;

function getRemainingTime(deadline: number) {
  return Math.max(0, deadline - Date.now());
}

export default function MatchFoundPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const match = location.state as MatchFoundState | null;
  const sessionId = match?.sessionId;
  const presentationEndsAt = match?.presentationEndsAt;

  const [remainingMs, setRemainingMs] = useState(() =>
    getRemainingTime(presentationEndsAt ?? Date.now()),
  );

  // Presentation countdown.
  useEffect(() => {
    if (
      !sessionId ||
      !Number.isSafeInteger(sessionId) ||
      sessionId <= 0 ||
      match?.status !== "matched"
    ) {
      navigate("/race/quick", { replace: true });
      return;
    }

    const deadline = presentationEndsAt ?? Date.now();

    // Skip presentation if its deadline has already passed.
    if (deadline <= Date.now()) {
      navigate(`/match/${sessionId}`, {
        replace: true,
      });
      return;
    }

    const interval = window.setInterval(() => {
      const remaining = getRemainingTime(deadline);

      setRemainingMs(remaining);

      if (remaining === 0) {
        window.clearInterval(interval);

        navigate(`/match/${sessionId}`, {
          replace: true,
        });
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [
    sessionId,
    match?.status,
    presentationEndsAt,
    navigate,
  ]);

  if (!match || !user || match.status !== "matched") {
    return null;
  }

  const players = [user, match.opponent];
  const countdown = Math.ceil(remainingMs / 1000);
  const progress = Math.min(1, remainingMs / PRESENTATION_DURATION_MS);

  return (
    <section className="flex min-h-0 w-full flex-col items-center overflow-y-auto px-3 py-5 sm:px-6 sm:py-8">
      <style>{`
        @keyframes match-found-card-enter {
          from { opacity: 0; transform: translateX(var(--match-enter-x)); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes match-found-fade-in {
          from { opacity: 0; transform: scale(0.92); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes match-found-count-pulse {
          0% { opacity: 0.65; transform: scale(0.9); }
          45% { opacity: 1; transform: scale(1.08); }
          100% { opacity: 1; transform: scale(1); }
        }
      `}</style>

      <div className="my-auto flex w-full max-w-2xl shrink-0 flex-col items-center gap-6 text-center sm:gap-8">
        {/* Page heading */}
        <div className="space-y-2">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold tracking-[0.18em] text-primary">
            <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
            RANKED MATCH
          </div>
          <h1 className="text-3xl font-bold text-primary sm:text-4xl">
            Match Found!
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Your opponent is ready. Prepare to race.
          </p>
        </div>

        {/* Player cards: the current player is always on the left. */}
        <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6">
          {players.map((player, index) => (
            <div key={player.id} className="contents">
              {index === 1 && (
                <div className="flex shrink-0 flex-col items-center gap-1 text-primary motion-safe:animate-[match-found-fade-in_400ms_ease-out_both]">
                  <Swords aria-hidden="true" className="size-6 sm:size-8" />
                  <span className="text-xl font-bold italic sm:text-2xl">VS</span>
                </div>
              )}

              <div
                className={`flex h-full min-w-0 flex-col items-center gap-3 rounded-2xl border bg-surface px-2 py-5 motion-safe:animate-[match-found-card-enter_450ms_ease-out_both] sm:gap-4 sm:px-5 sm:py-8 ${
                  index === 0
                    ? "border-primary/80 shadow-[0_0_24px_rgba(169,199,166,0.08)] [--match-enter-x:-18px]"
                    : "border-border [--match-enter-x:18px]"
                }`}
              >
                <UserAvatar
                  username={player.username}
                  avatarUrl={player.avatarUrl}
                  className={`size-14 shrink-0 border-2 bg-brand/15 text-xl font-semibold text-brand sm:size-24 sm:text-3xl ${
                    index === 0 ? "border-primary" : "border-secondary"
                  }`}
                />

                <div className="w-full min-w-0 space-y-1">
                  <h2 className="truncate text-base font-semibold text-foreground sm:text-xl" title={player.username}>
                    {player.username}
                  </h2>
                  <p className={`text-[10px] font-medium tracking-wider sm:text-xs ${index === 0 ? "text-primary" : "text-muted-foreground"}`}>
                    {index === 0 ? "YOU" : "OPPONENT"}
                  </p>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-center gap-1.5 text-primary sm:gap-2">
                    <Trophy aria-hidden="true" className="size-4 shrink-0 sm:size-5" />
                    <span className="text-xl font-bold tabular-nums sm:text-2xl">
                      {player.eloRating}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground sm:text-sm">Rating</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* The ring and number share the existing presentation deadline. */}
        <div className="flex flex-col items-center gap-2 sm:gap-3">
          <p className="text-sm text-foreground sm:text-base">Race starts in</p>
          <div className="relative flex size-24 items-center justify-center sm:size-28" role="timer" aria-label={`${countdown} seconds until race starts`}>
            <svg aria-hidden="true" viewBox="0 0 104 104" className="absolute inset-0 size-full -rotate-90">
              <circle cx="52" cy="52" r="46" fill="none" className="stroke-border" strokeWidth="4" />
              <circle
                cx="52"
                cy="52"
                r="46"
                fill="none"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
                className="stroke-primary motion-safe:transition-[stroke-dashoffset] motion-safe:duration-100 motion-safe:ease-linear"
              />
            </svg>
            <div className="absolute inset-2 rounded-full bg-background/70" aria-hidden="true" />
            <span key={countdown} aria-hidden="true" className="relative text-4xl font-bold tabular-nums text-primary motion-safe:animate-[match-found-count-pulse_350ms_ease-out] sm:text-5xl">
              {countdown}
            </span>
          </div>
          <p className="text-xs text-muted-foreground sm:text-sm">Get your fingers ready.</p>
        </div>
      </div>
    </section>
  );
}
