import { useEffect, useState } from "react";
import { getAdminStats } from "../services/adminApi";
import type { AdminStats } from "../types/admin";
import { getErrorMessage } from "../../services/apiError";

const metrics = [
  { key: "totalUsers", label: "Registered users", description: "Total registered accounts" },
  { key: "onlineUsers", label: "Online users", description: "Users currently online" },
  { key: "activeRaces", label: "Active races", description: "Races currently in progress" },
  { key: "completedRaces", label: "Completed races", description: "Total completed races" },
] as const;

export default function OverviewPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadStats() {
      try {
        const data = await getAdminStats(controller.signal);
        if (controller.signal.aborted) return;

        setStats(data);
        setUpdatedAt(new Date());
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadStats();
    return () => controller.abort();
  }, [refreshKey]);

  function handleRefresh() {
    if (loading) return;
    setError("");
    setLoading(true);
    setRefreshKey((current) => current + 1);
  }

  return (
    <section className="flex w-full min-w-0 flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl xl:text-5xl">
            Overview
          </h1>
          <p className="mt-3 text-base text-foreground/70 xl:text-lg">
            Monitor LeetSpeed platform activity.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="cursor-pointer rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <section aria-labelledby="platform-statistics" className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="platform-statistics" className="text-xl font-semibold sm:text-2xl">
            Platform statistics
          </h2>
          <p role="status" className="text-sm text-foreground/70">
            {updatedAt ? (
              <>
                Last updated: {" "}
                <time dateTime={updatedAt.toISOString()}>
                  {updatedAt.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </time>
              </>
            ) : loading ? (
              "Loading statistics..."
            ) : (
              "Statistics unavailable"
            )}
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-300/30 bg-red-400/10 p-4 text-sm text-red-200">
            <p>Unable to load statistics: {error}</p>
            {stats && <p className="mt-1">Showing the last successfully loaded statistics.</p>}
            <p className="mt-1">Use Refresh to try again.</p>
          </div>
        )}

        <div aria-busy={loading} className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:gap-6">
          {metrics.map((metric) => (
            <article
              key={metric.key}
              className="flex min-w-0 flex-col gap-4 rounded-2xl border border-border bg-surface p-6 xl:p-8"
            >
              <h3 className="text-lg font-semibold text-primary xl:text-xl">
                {metric.label}
              </h3>
              {loading && !stats ? (
                <div aria-hidden="true" className="h-12 w-32 rounded-lg bg-foreground/10 motion-safe:animate-pulse xl:h-16" />
              ) : (
                <p className="text-4xl font-semibold tabular-nums sm:text-5xl xl:text-6xl">
                  {stats ? stats[metric.key].toLocaleString("en-US") : "—"}
                </p>
              )}
              <p className="text-sm text-foreground/70 xl:text-base">
                {metric.description}
              </p>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}
