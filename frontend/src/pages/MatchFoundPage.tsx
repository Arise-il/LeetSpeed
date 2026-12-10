
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Trophy } from "lucide-react";

import { useAuth } from "../context/AuthContext";
import UserAvatar from "../components/ui/UserAvatar";
import type { MatchmakingMatched } from "../types/matchmaking";

type MatchFoundState = MatchmakingMatched & {
  presentationEndsAt?: number;
};

function getRemainingTime(deadline: number) {
  return Math.max(
    0,
    Math.ceil((deadline - Date.now()) / 1000),
  );
}

export default function MatchFoundPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const match = location.state as MatchFoundState | null;
  const sessionId = match?.sessionId;
  const presentationEndsAt = match?.presentationEndsAt;

  const [countdown, setCountdown] = useState(() =>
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

      setCountdown(remaining);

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

  return (
    <section className="flex min-h-0 w-full items-center justify-center px-4">
      <div className="flex w-full max-w-2xl flex-col items-center gap-8 text-center">

        {/* Page heading */}
        <div>
          <h1 className="text-4xl font-bold text-brand">
            Match Found!
          </h1>

          <p className="mt-2 text-muted-foreground">
            Get ready to race
          </p>
        </div>

        {/* Player cards */}
        <div className="flex w-full items-center gap-3 sm:gap-6">
          {players.map((player, index) => (
            <div
              key={player.id}
              className="contents"
            >
              {index === 1 && (
                <span className="shrink-0 text-2xl font-bold text-brand">
                  VS
                </span>
              )}

              <div className="flex min-w-0 flex-1 flex-col items-center gap-4 rounded-2xl border border-border bg-surface px-4 py-8">

                <UserAvatar
                  username={player.username}
                  avatarUrl={player.avatarUrl}
                  className="size-20 border-2 border-brand bg-brand/15 text-3xl font-semibold text-brand sm:size-24"
                />

                <h2 className="w-full truncate text-xl font-semibold text-foreground">
                  {player.username}
                </h2>

                <div className="flex items-center gap-2 text-brand">
                  <Trophy size={18} />

                  <span className="font-semibold">
                    {player.eloRating}
                  </span>
                </div>

                <p className="text-sm text-muted-foreground">
                  Elo rating
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Presentation countdown */}
        <div className="flex flex-col items-center gap-4">
          <p className="text-muted-foreground">
            Starting in...
          </p>

          <div className="flex gap-4">
            {[1, 2, 3].map((number) => (
              <div
                key={number}
                className={`flex size-12 items-center justify-center rounded-full border text-xl font-semibold transition-colors ${
                  number === countdown
                    ? "border-brand bg-brand text-primary-foreground"
                    : "border-brand/40 text-muted-foreground"
                }`}
              >
                {number}
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
}
