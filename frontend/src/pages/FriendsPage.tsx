
import { useEffect, useState } from "react";

import {
  getFriends,
  getFriendRequests,
  searchPlayers,
  sendFriendRequest,
  acceptFriendRequest,
  declineFriendRequest,
  removeFriend,
} from "../services/friendsApi";

import type {
  Friend,
  FriendRequest,
  PlayerSearchResult,
  FriendsResponse,
  FriendRequestsResponse,
  PlayerSearchResponse,
} from "../types/friends";

type ActivePanel = "friends" | "requests";

type ProfilePreview = {
  userId: number;
  username: string;
  rating: number;
};

function getPageLimits() {
  if (typeof window === "undefined") {
    return { friends: 5, requests: 2 };
  }

  const height = window.innerHeight;
  const mobile = window.innerWidth < 1024;

  if (height < 650) {
    return { friends: 2, requests: 1 };
  }

  if (height < 850) {
    return { friends: mobile ? 3 : 4, requests: 2 };
  }

  return { friends: 5, requests: 2 };
}

function calculateTotalPages(total: number, limit: number) {
  return Math.max(1, Math.ceil(total / limit));
}

function getInitial(username: string) {
  return username.charAt(0).toUpperCase();
}

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs sm:text-sm">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className="rounded-lg border border-[#456F68] px-3 py-2 text-[#D9D9D9] transition hover:bg-[#20373B] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Previous
      </button>

      <span className="text-[#D9D9D9]">
        Page {page} of {totalPages}
      </span>

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        className="rounded-lg border border-[#456F68] px-3 py-2 text-[#D9D9D9] transition hover:bg-[#20373B] disabled:cursor-not-allowed disabled:opacity-40"
      >
        Next
      </button>
    </div>
  );
}

function PlayerAvatar({ username }: { username: string }) {
  return (
    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#84A98C] font-semibold text-[#14282C] sm:size-12 sm:text-lg">
      {getInitial(username)}
    </div>
  );
}

function ProfileModal({
  player,
  onClose,
}: {
  player: ProfilePreview;
  onClose: () => void;
}) {
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="friend-profile-title"
        className="w-full max-w-sm rounded-2xl border border-[#456F68] bg-[#14282C] p-6 text-[#D9D9D9] shadow-xl"
      >
        <div className="flex items-start justify-between">
          <h2 id="friend-profile-title" className="text-xl font-semibold">
            Player Profile
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="text-xl text-[#898989] hover:text-white"
          >
            ×
          </button>
        </div>

        <div className="mt-6 flex flex-col items-center gap-3">
          <div className="flex size-20 items-center justify-center rounded-full bg-[#84A98C] text-3xl font-semibold text-[#14282C]">
            {getInitial(player.username)}
          </div>

          <h3 className="text-2xl font-semibold">{player.username}</h3>

          <p className="text-[#A9C7A6]">
            {player.rating} rating
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-7 w-full rounded-lg border border-[#456F68] py-3 transition hover:bg-[#20373B]"
        >
          Close
        </button>
      </div>
    </div>
  );
}

export default function FriendsPage() {
  const [limits, setLimits] = useState(getPageLimits);

  const [activePanel, setActivePanel] =
    useState<ActivePanel>("friends");

  const [friendsPage, setFriendsPage] = useState(1);
  const [requestsPage, setRequestsPage] = useState(1);
  const [searchPage, setSearchPage] = useState(1);

  const [friends, setFriends] =
    useState<FriendsResponse | null>(null);

  const [requests, setRequests] =
    useState<FriendRequestsResponse | null>(null);

  const [searchResults, setSearchResults] =
    useState<PlayerSearchResponse | null>(null);

  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [selectedPlayer, setSelectedPlayer] =
    useState<ProfilePreview | null>(null);

  const isSearching = search.trim().length > 0;

  // Adapt the number of visible rows to the screen size.
  useEffect(() => {
    function handleResize() {
      const next = getPageLimits();

      setLimits((current) => {
        if (
          current.friends === next.friends &&
          current.requests === next.requests
        ) {
          return current;
        }

        return next;
      });
    }

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // Load friends and incoming requests.
  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setLoading(true);

      try {
        const [friendsData, requestsData] = await Promise.all([
          getFriends(friendsPage, limits.friends),
          getFriendRequests(requestsPage, limits.requests),
        ]);

        if (cancelled) return;

        setFriends(friendsData);
        setRequests(requestsData);
        setError("");

        const friendsTotalPages = calculateTotalPages(
          friendsData.total,
          limits.friends
        );
        const requestsTotalPages = calculateTotalPages(
          requestsData.total,
          limits.requests
        );

        if (friendsPage > friendsTotalPages) {
          setFriendsPage(friendsTotalPages);
        }

        if (requestsPage > requestsTotalPages) {
          setRequestsPage(requestsTotalPages);
        }
      } catch {
        if (!cancelled) {
          setError("Failed to load friends. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadData();

    return () => {
      cancelled = true;
    };
  }, [
    friendsPage,
    requestsPage,
    limits.friends,
    limits.requests,
    refreshKey,
  ]);

  // Search for players with a small debounce.
  useEffect(() => {
    if (!isSearching) {
      setSearchResults(null);
      setSearchLoading(false);
      return;
    }

    let cancelled = false;
    setSearchLoading(true);
    setSearchResults(null);

    const timer = window.setTimeout(async () => {
      try {
        const result = await searchPlayers(
          search.trim(),
          searchPage,
          limits.friends
        );

        if (cancelled) return;

        setSearchResults(result);
        setError("");

        const searchTotalPages = calculateTotalPages(
          result.total,
          limits.friends
        );

        if (searchPage > searchTotalPages) {
          setSearchPage(searchTotalPages);
        }
      } catch {
        if (!cancelled) {
          setError("Failed to search players.");
        }
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    search,
    searchPage,
    limits.friends,
    refreshKey,
    isSearching,
  ]);

  async function runAction(action: () => Promise<unknown>) {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      await action();
      setRefreshKey((value) => value + 1);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function handleRemove(player: ProfilePreview) {
    const confirmed = window.confirm(
      `Remove ${player.username} from your friends?`
    );

    if (!confirmed) return;

    void runAction(() => removeFriend(player.userId));
  }

  function handleAddFriend(player: PlayerSearchResult) {
    void runAction(() => sendFriendRequest(player.userId));
  }

  function handleAccept(request: FriendRequest) {
    void runAction(() => acceptFriendRequest(request.requestId));
  }

  function handleDecline(request: FriendRequest) {
    void runAction(() => declineFriendRequest(request.requestId));
  }

  return (
    <div className="h-full w-full min-w-0 overflow-hidden px-4 py-4 text-[#D9D9D9] sm:px-8 lg:px-10">
      <div className="mx-auto flex h-full w-full max-w-[1340px] min-h-0 flex-col gap-4">

        {/* Header and search */}
        <div className="flex shrink-0 flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <h1 className="text-3xl font-semibold sm:text-4xl">
              Friends
            </h1>

            <p className="mt-1 text-sm text-[#898989]">
              Connect with other typists and race together.
            </p>
          </div>

          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setSearchPage(1);
            }}
            placeholder="Search players by username..."
            aria-label="Search players by username"
            className="w-full rounded-xl border border-[#456F68] bg-[#20373B] px-5 py-3 text-sm text-[#D9D9D9] outline-none placeholder:text-[#898989] focus:border-[#A9C7A6] md:max-w-[530px]"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="flex shrink-0 items-center justify-between gap-3 rounded-lg border border-red-500/50 bg-red-950/30 px-4 py-2 text-sm text-red-300"
          >
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setRefreshKey((value) => value + 1)}
              className="underline"
            >
              Retry
            </button>
          </div>
        )}

        {isSearching ? (
          /* Search results */
          <section className="min-h-0 w-full max-w-[835px] self-center overflow-hidden rounded-2xl border border-[#456F68] bg-[#14282C]/90 p-4 sm:p-6">
            <h2 className="mb-4 text-xl font-semibold">
              Search Results
            </h2>

            {searchLoading ? (
              <p className="text-sm text-[#898989]">
                Searching players...
              </p>
            ) : (
              <>
                <div className="space-y-2">
                  {searchResults?.items.map((player) => (
                    <div
                      key={player.userId}
                      className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-[#456F68] bg-[#20373B] p-3"
                    >
                      <PlayerAvatar username={player.username} />

                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">
                          {player.username}
                        </p>

                        <p className="text-xs text-[#898989]">
                          {player.rating} rating
                        </p>
                      </div>

                      {player.relationship === "friends" ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPlayer(player)}
                            className="rounded-lg border border-[#84A98C] px-3 py-2 text-xs text-[#A9C7A6] transition hover:bg-[#84A98C]/10"
                          >
                            View Profile
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleRemove(player)}
                            className="rounded-lg border border-red-500 px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                          >
                            Remove Friend
                          </button>
                        </div>
                      ) : player.relationship === "none" ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleAddFriend(player)}
                          className="rounded-lg bg-[#A9C7A6] px-4 py-2 text-sm font-medium text-[#14282C] transition hover:bg-[#84A98C] disabled:opacity-50"
                        >
                          Add Friend
                        </button>
                      ) : (
                        <span className="text-xs text-[#A9C7A6]">
                          {player.relationship === "outgoing_pending"
                            ? "Request Sent"
                            : "Request Received"}
                        </span>
                      )}
                    </div>
                  ))}

                  {searchResults?.items.length === 0 && (
                    <p className="py-6 text-center text-sm text-[#898989]">
                      No players found.
                    </p>
                  )}
                </div>

                {searchResults && (
                  <Pagination
                    page={searchPage}
                    totalPages={calculateTotalPages(searchResults.total, limits.friends)}
                    onChange={setSearchPage}
                  />
                )}
              </>
            )}
          </section>
        ) : (
          <>
            {/* Mobile and tablet tabs */}
            <div className="flex shrink-0 gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setActivePanel("friends")}
                aria-pressed={activePanel === "friends"}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  activePanel === "friends"
                    ? "bg-[#A9C7A6] text-[#14282C]"
                    : "border border-[#456F68] bg-[#20373B] text-[#D9D9D9]"
                }`}
              >
                My Friends ({friends?.total ?? 0})
              </button>

              <button
                type="button"
                onClick={() => setActivePanel("requests")}
                aria-pressed={activePanel === "requests"}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  activePanel === "requests"
                    ? "bg-[#A9C7A6] text-[#14282C]"
                    : "border border-[#456F68] bg-[#20373B] text-[#D9D9D9]"
                }`}
              >
                Requests ({requests?.total ?? 0})
              </button>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,835fr)_minmax(0,440fr)]">

              {/* My Friends */}
              <section
                className={`min-w-0 rounded-2xl border border-[#456F68] bg-[#14282C]/90 p-4 sm:p-5 lg:p-6 ${
                  activePanel === "friends" ? "block" : "hidden"
                } lg:block`}
              >
                <h2 className="text-xl font-semibold">
                  My Friends ({friends?.total ?? 0})
                </h2>

                <p className="mb-4 mt-1 text-sm text-[#898989]">
                  Your typing partners and rivals.
                </p>

                {loading && !friends ? (
                  <p className="text-sm text-[#898989]">
                    Loading friends...
                  </p>
                ) : (
                  <>
                    <div className="space-y-2">
                      {friends?.items.map((friend: Friend) => (
                        <div
                          key={friend.userId}
                          className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-[#456F68] bg-[#20373B] p-3"
                        >
                          <PlayerAvatar username={friend.username} />

                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">
                              {friend.username}
                            </p>

                            <p className="text-xs text-[#898989]">
                              {friend.rating} rating
                              {" · "}
                              {friend.isOnline == null
                                ? "Status unknown"
                                : friend.isOnline
                                  ? "Online"
                                  : "Offline"}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedPlayer(friend)}
                              className="rounded-lg border border-[#84A98C] px-3 py-2 text-xs text-[#A9C7A6] transition hover:bg-[#84A98C]/10"
                            >
                              View Profile
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRemove(friend)}
                              className="rounded-lg border border-red-500 px-3 py-2 text-xs text-red-400 transition hover:bg-red-500/10 disabled:opacity-50"
                            >
                              Remove Friend
                            </button>
                          </div>
                        </div>
                      ))}

                      {friends?.items.length === 0 && (
                        <p className="py-6 text-center text-sm text-[#898989]">
                          You don't have any friends yet.
                        </p>
                      )}
                    </div>

                    {friends && (
                      <div className="mt-3">
                        <p className="text-xs text-[#898989]">
                          Showing{" "}
                          {friends.total === 0
                            ? 0
                            : (friendsPage - 1) * limits.friends + 1}
                          –
                          {Math.min(
                            friendsPage * limits.friends,
                            friends.total
                          )}{" "}
                          of {friends.total} friends
                        </p>

                        <Pagination
                          page={friendsPage}
                          totalPages={calculateTotalPages(friends.total, limits.friends)}
                          onChange={setFriendsPage}
                        />
                      </div>
                    )}
                  </>
                )}
              </section>

              {/* Friend Requests */}
              <section
                className={`min-w-0 rounded-2xl border border-[#456F68] bg-[#14282C]/90 p-4 sm:p-5 lg:p-6 ${
                  activePanel === "requests" ? "block" : "hidden"
                } lg:block`}
              >
                <h2 className="mb-4 text-xl font-semibold">
                  Friend Requests ({requests?.total ?? 0})
                </h2>

                {loading && !requests ? (
                  <p className="text-sm text-[#898989]">
                    Loading requests...
                  </p>
                ) : (
                  <>
                    <div className="space-y-4">
                      {requests?.items.map((request: FriendRequest) => (
                        <div
                          key={request.requestId}
                          className="border-b border-[#456F68] pb-4 last:border-b-0 last:pb-0"
                        >
                          <div className="flex items-center gap-3">
                            <PlayerAvatar
                              username={request.sender.username}
                            />

                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {request.sender.username}
                              </p>

                              <p className="text-xs text-[#898989]">
                                Sent you a friend request
                              </p>
                            </div>
                          </div>

                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleAccept(request)}
                              className="rounded-lg bg-[#A9C7A6] px-4 py-2 text-sm font-medium text-[#14282C] transition hover:bg-[#84A98C] disabled:opacity-50"
                            >
                              Accept
                            </button>

                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDecline(request)}
                              className="rounded-lg border border-[#456F68] px-4 py-2 text-sm transition hover:bg-[#20373B] disabled:opacity-50"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}

                      {requests?.items.length === 0 && (
                        <p className="text-sm text-[#898989]">
                          No pending friend requests.
                        </p>
                      )}
                    </div>

                    {requests && (
                      <div className="mt-4">
                        <p className="text-xs text-[#898989]">
                          Showing{" "}
                          {requests.total === 0
                            ? 0
                            : (requestsPage - 1) * limits.requests + 1}
                          –
                          {Math.min(
                            requestsPage * limits.requests,
                            requests.total
                          )}{" "}
                          of {requests.total} requests
                        </p>

                        <Pagination
                          page={requestsPage}
                          totalPages={calculateTotalPages(requests.total, limits.requests)}
                          onChange={setRequestsPage}
                        />
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </div>

      {/* Profile preview */}
      {selectedPlayer && (
        <ProfileModal
          player={selectedPlayer}
          onClose={() => setSelectedPlayer(null)}
        />
      )}
    </div>
  );
}
