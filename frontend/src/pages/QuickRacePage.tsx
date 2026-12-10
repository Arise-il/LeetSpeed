import { useEffect, useRef, useState } from "react";
import { useBlocker, useNavigate } from "react-router-dom";
import { Search, Trophy, Swords } from "lucide-react";

import { useAuth } from "../context/AuthContext";
import { useMatchmaking } from "../hooks/useMatchmaking";
import { getMatchDetails } from "../services/matchmakingApi";

export default function QuickRacePage() {
  const navigate = useNavigate();
  const { user, accessToken } = useAuth();

  const {
    status,
    isJoining,
    isCancelling,
    isRecovering,
    isReconnecting,
    isConnected,
    isStatusKnown,
    error,
    join,
    cancel,
    recoverStatus,
  } = useMatchmaking();

  const hasAutoJoined = useRef(false);
  const [now, setNow] = useState(Date.now);

  const leaveAttemptRef = useRef<"idle" | "pending" | "finished">("idle");
  const [leaveAttemptVersion, setLeaveAttemptVersion] = useState(0);
  const cancelButtonRef = useRef(false);

  // Block only internal navigation that leaves this page.
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (!accessToken || currentLocation.pathname === nextLocation.pathname) {
      return false;
    }

    if (status.status === "matched") {
      return nextLocation.pathname !== "/match-found" &&
        nextLocation.pathname !== `/match/${status.sessionId}`;
    }

    return !isStatusKnown || isJoining || isCancelling ||
      isRecovering || status.status === "searching";
  });

  // Wait for authoritative cancellation before allowing navigation.
  useEffect(() => {
    if (blocker.state !== "blocked") {
      if (blocker.state === "unblocked") leaveAttemptRef.current = "idle";
      return;
    }

    if (isJoining || isCancelling || isRecovering ||
        leaveAttemptRef.current === "pending") return;

    // A committed match wins over the requested navigation.
    if (status.status === "matched") {
      blocker.reset();
      return;
    }

    if (!isStatusKnown) {
      blocker.reset();
      return;
    }

    if (status.status !== "searching") {
      blocker.proceed();
      return;
    }

    // Cancellation failed and the backend still reports searching.
    if (leaveAttemptRef.current === "finished") {
      blocker.reset();
      return;
    }

    leaveAttemptRef.current = "pending";
    void cancel().finally(() => {
      leaveAttemptRef.current = "finished";
      setLeaveAttemptVersion(version => version + 1);
    });
  }, [blocker, status.status, isStatusKnown, isJoining, isCancelling,
    isRecovering, cancel, leaveAttemptVersion]);

  // Automatically join after initial recovery.
  useEffect(() => {
    if (
      blocker.state !== "unblocked" ||
      !isStatusKnown ||
      !isConnected ||
      isRecovering ||
      hasAutoJoined.current
    ) {
      return;
    }

    hasAutoJoined.current = true;

    if (status.status === "idle" || status.status === "cancelled") {
      void join();
    }
  }, [
    blocker.state,
    isStatusKnown,
    isConnected,
    isRecovering,
    status.status,
    join,
  ]);

  // Recover match details and navigate.
  useEffect(() => {
    if (isRecovering || !isStatusKnown || blocker.state !== "unblocked") return;

    if (status.status === "cancelled" && cancelButtonRef.current) {
      navigate("/", { replace: true });
      return;
    }

    if (status.status !== "matched") return;

    const match = status;
    const controller = new AbortController();

    async function openMatch() {
      try {
        const details = await getMatchDetails(
          match.sessionId,
          controller.signal,
        );

        if (controller.signal.aborted) return;

        const startAt = details.startedAt
          ? Date.parse(details.startedAt)
          : NaN;

        const matchStatus = details.status.toLowerCase();

        const skipPresentation =
          matchStatus === "racing" ||
          matchStatus === "finished" ||
          matchStatus === "aborted" ||
          !Number.isFinite(startAt) ||
          startAt - Date.now() <= 3000;

        if (skipPresentation) {
          navigate(`/match/${match.sessionId}`, {
            replace: true,
          });
        } else {
          navigate("/match-found", {
            replace: true,
            state: {
              ...match,
              presentationEndsAt: Date.now() + 3000,
            },
          });
        }
      } catch {
        if (controller.signal.aborted) return;

        // Let MatchPage synchronize directly with the backend.
        navigate(`/match/${match.sessionId}`, {
          replace: true,
        });
      }
    }

    void openMatch();

    return () => controller.abort();
  }, [status, isRecovering, isStatusKnown, blocker.state, navigate]);

  // Update the displayed elapsed time.
  useEffect(() => {
    if (status.status !== "searching") return;

    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, [status.status]);

  const elapsed =
    status.status === "searching"
      ? Math.max(
          0,
          Math.floor(
            (now - Date.parse(status.joinedAt)) / 1000,
          ),
        )
      : 0;

  const minutes = String(
    Math.floor(elapsed / 60),
  ).padStart(2, "0");

  const seconds = String(elapsed % 60).padStart(2, "0");

  const timedOut = status.status === "timeout";
  const canSearchAgain = timedOut || status.status === "cancelled" ||
    (error && status.status === "idle");

  return (
    <section className="flex w-full min-h-0 items-center justify-center px-4">
      <div className="flex w-full max-w-lg flex-col items-center gap-5 text-center">

        {/* Page heading */}
        <div>
          <h1 className="text-3xl font-bold text-foreground">
            {timedOut
              ? "No opponent found"
              : "Finding an opponent"}
          </h1>

          <p className="mt-2 text-muted-foreground">
            {timedOut
              ? "Try searching again for another opponent."
              : "We're looking for a player with a similar skill level."}
          </p>
        </div>

        {/* Searching animation */}
        <div className="relative flex size-36 items-center justify-center">
          {!timedOut && (
            <>
              <div className="absolute inset-0 rounded-full border border-brand/20" />

              <div className="absolute inset-4 rounded-full border border-brand/40" />

              <div className="absolute inset-8 animate-ping rounded-full bg-brand/15" />
            </>
          )}

          <div className="relative flex size-16 items-center justify-center rounded-full bg-brand/15 text-brand">
            <Search size={30} />
          </div>
        </div>

        {/* Rating and race type */}
        <div className="grid w-full grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-surface p-4">
            <Trophy className="mx-auto mb-2 text-brand" />

            <p className="text-sm text-muted-foreground">
              Your rating
            </p>

            <p className="text-xl font-semibold text-foreground">
              {user?.eloRating ?? "—"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-surface p-4">
            <Swords className="mx-auto mb-2 text-brand" />

            <p className="text-sm text-muted-foreground">
              Race type
            </p>

            <p className="text-xl font-semibold text-foreground">
              Ranked
            </p>
          </div>
        </div>

        {/* Search timer */}
        {!timedOut && (
          <div>
            <p className="text-sm text-muted-foreground">
              {status.status === "matched"
                ? "Preparing your match..."
                : isRecovering
                  ? "Synchronizing..."
                  : isReconnecting || !isConnected
                    ? "Reconnecting..."
                    : isJoining
                      ? "Joining matchmaking..."
                      : "Searching for opponent"}
            </p>

            <p className="mt-1 font-mono text-3xl text-foreground">
              {minutes}:{seconds}
            </p>
          </div>
        )}

        {blocker.state === "blocked" && (
          <p role="status" className="text-sm text-muted-foreground">
            Resolving matchmaking before leaving...
          </p>
        )}

        {/* Error message */}
        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}

        {/* Action buttons */}
        {!isStatusKnown && !isRecovering ? (
          <button
            onClick={() => void recoverStatus()}
            className="w-full rounded-lg bg-brand px-5 py-3 font-medium text-primary-foreground"
          >
            Retry connection
          </button>
        ) : canSearchAgain ? (
          <button
            onClick={() => {
              cancelButtonRef.current = false;
              void join();
            }}
            disabled={!isConnected || isJoining || isRecovering}
            className="w-full rounded-lg bg-brand px-5 py-3 font-medium text-primary-foreground disabled:opacity-50"
          >
            Search again
          </button>
        ) : (
          <button
            onClick={() => {
              cancelButtonRef.current = true;
              void cancel();
            }}
            disabled={
              !isStatusKnown ||
              status.status !== "searching" ||
              isJoining ||
              isCancelling ||
              isRecovering
            }
            className="w-full rounded-lg border border-border bg-surface px-5 py-3 font-medium text-foreground disabled:opacity-50"
          >
            {isCancelling ? "Cancelling..." : "Cancel"}
          </button>
        )}

        {canSearchAgain && (
          <button
            onClick={() => navigate("/", { replace: true })}
            className="text-sm text-muted-foreground"
          >
            Back to Home
          </button>
        )}

      </div>
    </section>
  );
}
