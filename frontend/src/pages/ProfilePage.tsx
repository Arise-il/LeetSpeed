import { useEffect, useState } from "react";
import { ArrowLeft, TrendingUp } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import NotFoundPage from "./NotFoundPage";
import { EditProfileModal } from "../components/EditProfileModal";

import {
  fetchProfile,
  updateProfile,
  uploadProfileAvatar,
} from "../services/profileApi";
import type { PlayerProfile } from "../types/profile";

import bestWpmIcon from "../assets/profile/best-wpm.svg";
import averageWpmIcon from "../assets/profile/average-wpm.svg";
import accuracyIcon from "../assets/profile/accuracy.svg";
import trophyIcon from "../assets/profile/trophy.svg";
import totalRacesIcon from "../assets/profile/total-races.svg";
import calendarIcon from "../assets/profile/calendar.svg";
import globalRankIcon from "../assets/profile/global-rank.svg";
import recentActivityIcon from "../assets/profile/recent-activity.svg";

const scrollbarStyle = {
  scrollbarWidth: "thin" as const,
  scrollbarColor: "#A9C7A6 #1D3438",
};

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function ProfilePage() {
  const { userId } = useParams<"userId">();
  if (userId === undefined) return <ProfileView key="me" />;

  const id = Number(userId);
  if (!/^\d+$/.test(userId) || !Number.isSafeInteger(id) || id < 1) {
    return <NotFoundPage />;
  }

  return <ProfileView key={id} userId={id} />;
}

function ProfileView({ userId }: { userId?: number }) {
  const isOwnProfile = userId === undefined;
  const backToFriends = !isOwnProfile && (
    <Link
      to="/friends"
      className="inline-flex items-center gap-2 self-start rounded-lg px-3 py-2 text-sm text-[#CAD2C5] hover:bg-[#284549] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D8E5CF]"
    >
      <ArrowLeft size={18} aria-hidden="true" />
      Back to friends
    </Link>
  );
  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError("");
    fetchProfile(controller.signal, userId)
      .then((profile) => {
        if (!controller.signal.aborted) setPlayer(profile);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setLoadError(
            error instanceof Error ? error.message : "Could not load profile.",
          );
      });
    return () => controller.abort();
  }, [retry, userId]);

  async function saveProfile(username: string, avatar: File | null) {
    if (username !== player?.username) {
      const updated = await updateProfile({ username });
      setPlayer(
        (current) => current && { ...current, username: updated.username },
      );
    }

    if (avatar) {
      const avatarUrl = await uploadProfileAvatar(avatar);
      setPlayer((current) => current && { ...current, avatarUrl });
    }
    setIsEditing(false);
  }

  if (!player)
    return (
      <div className="mx-auto flex h-full w-full max-w-[1366px] flex-col items-center justify-center gap-4 p-6 text-[#CAD2C5]">
        {backToFriends}
        <p role={loadError ? "alert" : "status"}>
          {loadError || "Loading profile…"}
        </p>
        {loadError && (
          <button
            type="button"
            className="rounded-xl bg-[#A9C7A6] px-5 py-2 text-[#14282C]"
            onClick={() => {
              setLoadError("");
              setRetry((value) => value + 1);
            }}
          >
            Retry
          </button>
        )}
      </div>
    );

  const accuracy = player.stats?.averageaccuracy;
  const joinedAt = player.joinedAt ?? player.createdAt;
  const recentGames = player.recentGames?.slice(0, 10) ?? [];
  const stats = [
    {
      label: "Best WPM",
      value: player.stats?.bestWpm ?? "Null",
      icon: bestWpmIcon,
    },
    {
      label: "Average WPM",
      value: player.stats?.averageWpm ?? "Null",
      icon: averageWpmIcon,
    },
    {
      label: "Average Accuracy",
      value: accuracy == null ? "Null" : `${accuracy.toFixed(1)}%`,
      icon: accuracyIcon,
    },
    {
      label: "Races won",
      value: player.stats?.racesWon ?? player.stats?.wins ?? "Null",
      icon: trophyIcon,
    },
    {
      label: "Total races",
      value: player.stats?.totalRaces ?? player.stats?.matchesPlayed ?? "Null",
      icon: totalRacesIcon,
    },
  ];
  return (
    <div
      className="h-full min-h-0 min-w-0 w-full overflow-y-auto"
      style={scrollbarStyle}
    >
      <div className="mx-auto flex min-h-full w-full max-w-[1366px] flex-col gap-4 p-3 sm:gap-5 sm:p-5 lg:p-6">
        {backToFriends}
        {/* Profile information */}
        <section className="shrink-0 rounded-3xl border border-[#354F52] bg-[#1D3438] p-5 sm:p-7 xl:rounded-[35px] xl:px-10">
          {isOwnProfile && isEditing && (
            <EditProfileModal
              username={player.username}
              avatarUrl={player.avatarUrl}
              onClose={() => setIsEditing(false)}
              onSave={saveProfile}
            />
          )}
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start lg:items-center lg:gap-8">
            {/* Avatar */}
            <div className="size-24 shrink-0 overflow-hidden rounded-full bg-[#CAD2C5] sm:size-28 xl:size-36">
              {player.avatarUrl ? (
                <img
                  src={player.avatarUrl}
                  alt={`${player.username}'s avatar`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-4xl font-semibold text-[#1D3438]">
                  {player.username.charAt(0).toUpperCase()}
                </div>
              )}
            </div>

            <div className="grid min-w-0 w-full flex-1 grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-0">
              {/* Name and edit button */}
              <div className="flex min-w-0 flex-col items-center justify-center text-center sm:items-start sm:text-left lg:pr-6">
                <h1 className="max-w-full text-2xl text-white [overflow-wrap:anywhere] xl:text-4xl">
                  {player.username}
                </h1>

                {isOwnProfile && (
                  <button
                    type="button"
                    className="mt-4 rounded-[14px] border border-[#D8E5CF] bg-[#14282C] px-6 py-2.5 text-sm text-[#D8E5CF] transition-colors hover:bg-[#284549] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D8E5CF] sm:px-8 sm:text-base"
                    onClick={() => setIsEditing(true)}
                  >
                    Edit profile
                  </button>
                )}
              </div>

              {/* Elo rating, join date, and rank */}
              <div className="flex min-w-0 flex-col justify-center gap-4 border-t border-[#40595B] pt-5 text-base text-[#AEACAC] lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0 xl:gap-5 xl:pl-12 xl:text-lg">
                <div className="flex items-center gap-3 sm:gap-4">
                  <TrendingUp
                    aria-hidden="true"
                    className="size-8 shrink-0 text-[#A9C7A6] xl:size-10"
                  />
                  <span className="min-w-0 break-words">
                    <strong>
                      {player.eloRating?.toLocaleString("en-US") ?? "—"}
                    </strong>{" "}
                    Elo Rating
                  </span>
                </div>

                <div className="flex items-center gap-3 sm:gap-4">
                  <img
                    src={calendarIcon}
                    alt=""
                    className="size-8 shrink-0 object-contain xl:size-10"
                  />
                  <span className="min-w-0">
                    Joined{" "}
                    {joinedAt ? (
                      <time dateTime={joinedAt}>{formatDate(joinedAt)}</time>
                    ) : (
                      "Null"
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-3 sm:gap-4">
                  <img
                    src={globalRankIcon}
                    alt=""
                    className="size-8 shrink-0 object-contain xl:size-10"
                  />
                  <span className="min-w-0">
                    <strong>
                      {player.globalRank == null
                        ? "Null"
                        : `#${player.globalRank.toLocaleString("en-US")}`}
                    </strong>{" "}
                    Global Rank
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Statistics */}
        <section
          aria-label="Player statistics"
          className="grid shrink-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4"
        >
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex min-w-0 items-center gap-2 rounded-2xl border border-[#354F52] bg-[#1D3438] px-3 py-4 sm:gap-3 sm:px-4 sm:py-5 xl:gap-4 xl:rounded-[30px] xl:px-5 xl:py-7"
            >
              <img
                src={stat.icon}
                alt=""
                className="size-7 shrink-0 object-contain sm:size-9 xl:size-12"
              />

              <div className="min-w-0">
                <h2 className="text-xs text-[#AEACAC] sm:text-sm xl:text-base">
                  {stat.label}
                </h2>

                <p className="mt-1 text-xl font-extrabold text-white sm:text-2xl xl:text-3xl">
                  {stat.value}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* Recent activity */}
        <section className="flex min-h-[320px] flex-1 flex-col rounded-3xl border border-[#354F52] bg-[#1D3438] p-4 sm:p-6 xl:rounded-[35px]">
          <div className="mb-4 flex shrink-0 items-center gap-3 sm:gap-4">
            <img
              src={recentActivityIcon}
              alt=""
              className="size-9 shrink-0 object-contain sm:size-12"
            />

            <div>
              <h2 className="text-xl text-white sm:text-2xl">
                Recent activity
              </h2>
              {recentGames.length > 0 && (
                <p className="mt-1 text-sm text-[#898989] sm:text-base">
                  Last 10 games
                </p>
              )}
            </div>
          </div>

          {/* Fills remaining space without growing to fit all rows */}
          {recentGames.length === 0 ? (
            <p className="flex flex-1 items-center justify-center px-4 py-10 text-center text-[#AEACAC]">
              {isOwnProfile
                ? "You haven’t played any games yet. Play your first game to see your results here."
                : `${player.username} hasn’t played any games yet.`}
            </p>
          ) : (
            <div className="relative min-h-0 flex-1">
              <div
                tabIndex={0}
                role="region"
                aria-label="Recent game results"
                className="absolute inset-0 overflow-auto rounded-lg focus-visible:outline-2 focus-visible:outline-[#A9C7A6]"
                style={scrollbarStyle}
              >
                <table className="w-full min-w-[640px] text-left text-sm text-white xl:text-base">
                  <thead className="sticky top-0 z-10 bg-[#1D3438] text-[#898989]">
                    <tr>
                      <th scope="col" className="px-3 py-3 font-normal sm:px-4">
                        Date
                      </th>
                      <th scope="col" className="px-3 py-3 font-normal sm:px-4">
                        Mode
                      </th>
                      <th scope="col" className="px-3 py-3 font-normal sm:px-4">
                        WPM
                      </th>
                      <th scope="col" className="px-3 py-3 font-normal sm:px-4">
                        Accuracy
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentGames.map((game) => (
                      <tr key={game.id} className="border-b border-[#40595B]">
                        <td className="whitespace-nowrap px-3 py-3 sm:px-4">
                          {formatDate(game.playedAt)}
                        </td>

                        <td className="px-3 py-3 sm:px-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-[11px] bg-[#BAE4B6] px-3 py-0.5 text-sm text-black">
                              {game.mode}
                            </span>

                            {game.numbers && (
                              <span className="rounded-[11px] bg-[#E3C37E] px-3 py-0.5 text-sm text-black">
                                Numbers
                              </span>
                            )}

                            {game.punctuation && (
                              <span className="rounded-[11px] bg-[#E3827E] px-3 py-0.5 text-sm text-black">
                                Punctuation
                              </span>
                            )}

                            <span className="rounded-[11px] bg-[#8E7EE3] px-3 py-0.5 text-sm capitalize text-black">
                              {game.difficulty}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3 font-semibold sm:px-4">
                          {game.wpm}
                        </td>

                        <td className="whitespace-nowrap px-3 py-3 font-semibold sm:px-4">
                          {game.accuracy.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
