import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useParams, useNavigate } from "react-router-dom";
import {
  Check,
  CircleAlert,
  Copy,
  Crown,
  Eye,
  Info,
  LogOut,
  Plus,
  Settings2,
  UsersRound,
  X,
} from "lucide-react";

import UserAvatar from "../components/ui/UserAvatar";
import { FriendAvatar, FriendPresence } from "../components/ui/FriendPresence";
import { useFriendPresence } from "../hooks/useFriendPresence";
import RoomChat from "../components/private-room/RoomChat";
import RoomConfigForm from "../components/private-room/RoomConfigForm";
import {
  getRoom,
  normalizeRoom,
  updateRoom,
  setPlayerReady,
  leaveRoom,
  startMatch,
} from "../services/roomApi";
import { ApiError, getErrorMessage } from "../services/apiError";
import { sendRoomInvite } from "../services/notificationApi";
import { useAuth } from "../context/AuthContext";
import { useRoomSocket } from "../hooks/useRoomSocket";
import { useToast } from "../hooks/useToast";

import type { Room, RoomConfig } from "../types/room";

const avatarColors = [
  "bg-[#84A98C]",
  "bg-[#F29A9D]",
  "bg-[#F2C66D]",
  "bg-[#A9A0E8]",
];

// Keep unexpected technical errors out of the room UI.
function getRoomErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError || error instanceof TypeError) {
    return getErrorMessage(error);
  }
  return fallback;
}

export default function RoomPage() {
  const { roomId } = useParams();
  const location = useLocation();
  const exitedMatchId = (location.state as { exitedMatchId?: number } | null)?.exitedMatchId;
  const { showToast } = useToast();

  const { user, authLoading, userLoading } = useAuth();
  const currentUserId = user?.id ?? null;

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roomRetry, setRoomRetry] = useState(0);
  const [canRetryRoom, setCanRetryRoom] = useState(true);
  const [roomSocketError, setRoomSocketError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteBusyId, setInviteBusyId] = useState<number | null>(null);
  const [friendsRetry, setFriendsRetry] = useState(0);
  const { friends: inviteFriends, loading: inviteLoading, error: inviteError } =
    useFriendPresence(1, 100, friendsRetry, showInvite);
  const inviteBusyRef = useRef(false);

  const [readyLoading, setReadyLoading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);

  const [leaving, setLeaving] = useState(false);

  const navigate = useNavigate();
  const leaveRef = useRef(false);

  const savingRef = useRef(false);
  const startRequestRef = useRef<symbol | null>(null);
  const matchNavigationRef = useRef(false);

  // Ignore old start responses after leaving this room page.
  useEffect(() => {
    matchNavigationRef.current = false;
    setStarting(false);
    return () => {
      startRequestRef.current = null;
    };
  }, [roomId]);

  // Both HTTP and Socket.IO can deliver the same matchId to the host.
  const navigateToMatch = useCallback((matchId: number) => {
    // Stay in the room if the active match is the one the player just left.
    if (!Number.isSafeInteger(matchId) || matchId <= 0 || matchId === exitedMatchId || matchNavigationRef.current) {
      return;
    }

    matchNavigationRef.current = true;
    navigate(`/match/${matchId}`, { replace: true, state: { roomId: Number(roomId) } });
  }, [exitedMatchId, navigate, roomId]);

  // Start room updates only after the initial room has loaded.
  // The server sends a fresh snapshot after each successful subscription.
  useRoomSocket(room && room.roomId === Number(roomId) ? room.roomId : null, {
    onRoomState: (updatedRoom) => {
      setRoom(normalizeRoom(updatedRoom));
      setRoomSocketError(null);
    },
    onRoomClosed: (message) => {
      startRequestRef.current = null;
      setStarting(false);
      setRoom(null);
      setCanRetryRoom(false);
      setShowInvite(false);
      setShowConfig(false);
      setError(message);
    },
    onRoomStarted: (matchId) => {
      navigateToMatch(matchId);
    },
    onRoomError: (message) => {
      setRoomSocketError(message);
    },
  });

  useEffect(() => {
    let cancelled = false;

    if (authLoading || userLoading) {
      return;
    }

    async function loadRoom() {
      setLoading(true);
      setError(null);
      setCanRetryRoom(true);
      setRoomSocketError(null);
      setCopied(false);
      setRoom(null);

      try {
        const id = Number(roomId);

        if (!roomId || !Number.isSafeInteger(id) || id <= 0) {
          if (!cancelled) {
            setError("This room link is invalid. Please check the link and try again.");
            setCanRetryRoom(false);
          }
          return;
        }

        if (currentUserId === null) {
          if (!cancelled) {
            setError("Please sign in to access this room.");
            setCanRetryRoom(false);
          }
          return;
        }

        const data = await getRoom(id);

        if (!cancelled) {
          setRoom(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getRoomErrorMessage(err, "We couldn't load your room. Please try again."));
          if (err instanceof ApiError &&
              (err.status === 404 || err.status === 401 || err.status === 403)) {
            setCanRetryRoom(false);
          }
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadRoom();

    return () => {
      cancelled = true;
    };
  }, [roomId, currentUserId, authLoading, userLoading, roomRetry]);

  // A fresh room snapshot can recover a start event missed during disconnection.
  useEffect(() => {
    if (!room || room.roomId !== Number(roomId)) return;
    if (
      (room.status === "starting" || room.status === "racing") &&
      typeof room.currentMatchId === "number"
    ) {
      navigateToMatch(room.currentMatchId);
    }
  }, [room, roomId, navigateToMatch]);

  async function toggleReady(playerId: number) {
    if (!room || playerId !== currentUserId || readyLoading || startRequestRef.current !== null) {
      return;
    }

    if (room.status !== "waiting") return;

    const player = room.players.find((player) => player.id === currentUserId);

    if (!player) return;

    setReadyLoading(true);

    try {
      const result = await setPlayerReady(room.roomId, !player.isReady);

      setRoom((previous) => {
        if (!previous || previous.roomId !== room.roomId) return previous;

        return {
          ...previous,
          players: previous.players.map((player) =>
            player.id === result.playerId
              ? { ...player, isReady: result.isReady }
              : player,
          ),
        };
      });
    } catch (err) {
      showToast({
        title: "Unable to update readiness",
        message: getRoomErrorMessage(err, "We couldn't update your ready status. Please try again."),
        kind: "error",
      });
    } finally {
      setReadyLoading(false);
    }
  }

  async function handleSave(updatedConfig: RoomConfig) {
    if (!room || room.ownerId !== currentUserId || savingRef.current) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSaveError(null);

    try {
      const updatedRoom = await updateRoom(room.roomId, updatedConfig);

      setRoom((previous) => previous?.roomId === updatedRoom.roomId ? updatedRoom : previous);
      setShowConfig(false);
      showToast({
        title: "Room settings saved",
        message: "Your room configuration has been updated.",
        kind: "success",
      });
    } catch (err) {
      setSaveError(getRoomErrorMessage(err, "We couldn't save your room settings. Please try again."));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function openConfig() {
    setSaveError(null);
    setShowConfig(true);
  }

  function closeConfig() {
    if (savingRef.current) return;

    setShowConfig(false);
    setSaveError(null);
  }

  async function handleInviteFriend(receiverUserId: number) {
    if (
      !room || inviteBusyRef.current ||
      !showInvite || inviteLoading ||
      inviteFriends?.items.find((friend) => friend.userId === receiverUserId)?.isOnline !== true ||
      room.ownerId !== currentUserId || room.status !== "waiting" ||
      room.players.length >= room.config.maxPlayers ||
      room.players.some((player) => player.id === receiverUserId)
    ) return;

    // Only block requests in flight. The backend checks pending invitations.
    inviteBusyRef.current = true;
    setInviteBusyId(receiverUserId);
    try {
      await sendRoomInvite(room.roomId, receiverUserId);
      showToast({
        title: "Invitation sent",
        message: "Your friend has been invited to the room.",
        kind: "success",
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === "FRIEND_OFFLINE") {
        // Presence can change between rendering the button and sending the request.
        setFriendsRetry((value) => value + 1);
        showToast({
          title: "Friend is offline",
          message: "This friend is offline. Try again when they are online.",
          kind: "warning",
        });
      } else if (err instanceof ApiError && err.code === "INVITE_ALREADY_EXISTS") {
        showToast({
          title: "Already invited",
          message: "An invitation already exists for this friend.",
          kind: "warning",
        });
      } else {
        showToast({
          title: "Unable to send invitation",
          message: getRoomErrorMessage(err, "We couldn't send the invitation. Please try again."),
          kind: "error",
        });
      }
    } finally {
      inviteBusyRef.current = false;
      setInviteBusyId(null);
    }
  }

  async function copyRoomCode() {
    if (!room) return;

    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopied(true);
    } catch {
      setCopied(false);
      showToast({
        title: "Unable to copy room code",
        message: "Please copy the room code manually.",
        kind: "error",
      });
    }
  }

  async function handleLeaveRoom() {
    if (!room || leaveRef.current || startRequestRef.current !== null) return;

    leaveRef.current = true;
    setLeaving(true);

    try {
      await leaveRoom(room.roomId);
      if (matchNavigationRef.current) return;

      showToast({
        title: "Room left",
        message: "You've left the private room.",
        kind: "success",
      });
      navigate("/", { replace: true });
    } catch (err) {
      if (matchNavigationRef.current) return;
      showToast({
        title: "Unable to leave room",
        message: getRoomErrorMessage(err, "We couldn't leave the room. Please try again."),
        kind: "error",
      });
    } finally {
      setLeaving(false);
      leaveRef.current = false;
    }
  }

  async function handleStartRace() {
    if (!room || startRequestRef.current !== null || matchNavigationRef.current ||
        leaveRef.current || savingRef.current || readyLoading) return;

    const isHost = room.ownerId === currentUserId;

    const canStart =
      room.status === "waiting" &&
      room.players.length >= 2 &&
      room.players.every((player) => player.isReady);

    if (!isHost || !canStart) return;

    const request = Symbol();
    startRequestRef.current = request;
    setStarting(true);

    try {
      const { matchId } = await startMatch(room.roomId);
      if (startRequestRef.current !== request || matchNavigationRef.current) return;

      if (!Number.isSafeInteger(matchId) || matchId <= 0) {
        throw new Error("Invalid match ID in start response");
      }

      navigateToMatch(matchId);
    } catch (err) {
      if (startRequestRef.current !== request || matchNavigationRef.current) return;
      showToast({
        title: "Unable to start race",
        message: getRoomErrorMessage(err, "We couldn't start the race. Please try again."),
        kind: "error",
      });
    } finally {
      if (startRequestRef.current === request) {
        startRequestRef.current = null;
        setStarting(false);
      }
    }
  }

  if (loading || authLoading || userLoading) {
    return (
      <section className="flex h-full items-center justify-center">
        <p className="text-foreground">Loading room...</p>
      </section>
    );
  }

  if (error || !room) {
    return (
      <section className="flex h-full w-full items-center justify-center overflow-y-auto px-4 py-6">
        <div className="w-full max-w-md rounded-[18px] border border-border bg-surface p-6 text-center shadow-xl sm:p-8">
          <CircleAlert size={36} aria-hidden="true" className="mx-auto mb-4 text-red-300" />
          <h1 className="text-xl font-semibold text-foreground">Unable to access room</h1>
          <p role="alert" className="mt-2 text-sm text-red-300">
            {error ?? "This room is no longer available."}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {canRetryRoom && error && (
              <button type="button" onClick={() => setRoomRetry((value) => value + 1)} className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary">
                Try again
              </button>
            )}
            <button type="button" onClick={() => navigate("/", { replace: true })} className="rounded-lg border border-border px-4 py-2 text-sm text-foreground hover:bg-background">
              Back to Home
            </button>
          </div>
        </div>
      </section>
    );
  }

  const { players, ownerId, config } = room;

  const isHost = ownerId === currentUserId;
  const availableFriends = (inviteFriends?.items ?? [])
    .filter((friend) => !players.some((player) => player.id === friend.userId))
    .sort((a, b) => Number(b.isOnline === true) - Number(a.isOnline === true));

  const canStart =
    room.status === "waiting" &&
    players.length >= 2 &&
    players.every((player) => player.isReady);

  return (
    <section className="h-full w-full min-w-0 overflow-y-auto overflow-x-hidden px-4 pb-20 pt-6 sm:px-6 lg:pt-10">
      <div className="mx-auto w-full max-w-[1120px] rounded-[18px] border border-border bg-surface/95 p-5 shadow-xl shadow-black/10 sm:p-8 lg:p-10">
        {/* Room header */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Room information */}
          <div className="flex min-w-0 items-start gap-4">
            <UsersRound
              size={44}
              strokeWidth={1.7}
              className="mt-1 shrink-0 text-foreground"
            />

            <div className="min-w-0">
              <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">
                Private Room
              </h1>

              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground sm:text-base">
                <span>Room code:</span>

                <span className="font-semibold tracking-wider text-foreground">
                  {room.roomCode}
                </span>

                <button
                  type="button"
                  onClick={copyRoomCode}
                  aria-label="Copy room code"
                  title="Copy room code"
                  className="ml-1 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-background hover:text-brand"
                >
                  {copied ? (
                    <Check size={18} className="text-brand" />
                  ) : (
                    <Copy size={18} />
                  )}
                </button>

                {copied && (
                  <span role="status" className="text-xs text-brand">
                    Copied!
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Room actions */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Host status */}
            {isHost && (
              <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E3C37E]/60 bg-background/40 px-3 text-xs font-semibold text-[#E3C37E] sm:text-sm">
                <Crown size={16} />
                You are the Host
              </span>
            )}

            {/* Configuration */}
            <button
              type="button"
              disabled={starting}
              onClick={openConfig}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-brand/70 px-4 text-sm font-medium text-foreground transition-colors hover:bg-background"
            >
              {isHost ? <Settings2 size={17} /> : <Eye size={17} />}

              {isHost ? "Settings" : "View Settings"}
            </button>

            {/* Leave Room */}
            <button
              type="button"
              disabled={leaving || starting}
              onClick={handleLeaveRoom}
              title="Leave this room"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-red-500/70 px-4 text-sm font-medium text-red-400 opacity-70 disabled:cursor-not-allowed"
            >
              <LogOut size={17} />
              {leaving ? "Leaving..." : "Leave Room"}
            </button>
          </div>
        </div>

        {roomSocketError && (
          <div role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">
            <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span className="flex-1">{roomSocketError}</span>
            <button type="button" onClick={() => setRoomRetry((value) => value + 1)} className="shrink-0 font-medium underline">
              Retry
            </button>
          </div>
        )}

        <div className="my-7 h-px bg-border" />

        {/* Players heading */}
        <div className="mb-6 flex items-center gap-3">
          <UsersRound size={27} strokeWidth={1.7} className="text-foreground" />

          <h2 className="text-xl font-medium text-foreground">
            Players ({players.length}/{config.maxPlayers})
          </h2>
        </div>

        {/* Players grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-6">
          {Array.from({ length: config.maxPlayers }, (_, index) => {
            const player = players[index];

            // Clicking an empty slot opens invitations for the host.
            if (!player) {
              const canInvite = isHost && room.status === "waiting" && !starting;

              return (
                <button
                  key={`empty-${index}`}
                  type="button"
                  disabled={!canInvite}
                  onClick={() => {
                    setFriendsRetry((value) => value + 1);
                    setShowInvite(true);
                  }}
                  aria-label={
                    canInvite
                      ? "Invite a friend to this room"
                      : "Empty player slot"
                  }
                  className={`flex min-h-[110px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-foreground/30 bg-background/20 p-4 text-center transition-colors ${
                    canInvite
                      ? "cursor-pointer hover:border-brand hover:bg-brand/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      : "cursor-default"
                  }`}
                >
                  <span
                    className={`flex size-9 items-center justify-center rounded-full bg-foreground/25 text-foreground ${canInvite ? "hover:bg-brand/30" : ""}`}
                  >
                    <Plus size={20} />
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Waiting for a player...
                  </span>
                </button>
              );
            }

            const isCurrentUser = player.id === currentUserId;
            const isPlayerHost = player.id === ownerId;
            const isReady = player.isReady;

            const avatarColor =
              avatarColors[(player.id - 1) % avatarColors.length];

            return (
              <div
                key={player.id}
                className="flex min-h-[110px] min-w-0 items-center gap-3 rounded-xl border border-brand/50 bg-background/30 p-4 transition-colors sm:gap-4 sm:p-5"
              >
                {/* Avatar */}
                <UserAvatar
                  username={player.name}
                  avatarUrl={player.avatarUrl}
                  className={`size-12 text-xl font-semibold text-primary-foreground sm:size-14 ${avatarColor}`}
                />

                {/* Player information */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-medium text-foreground sm:text-base">
                      {player.name}
                      {isCurrentUser && (
                        <span className="text-[#E3C37E]"> (You)</span>
                      )}
                    </p>

                    {isPlayerHost && (
                      <Crown
                        size={14}
                        className="shrink-0 text-[#E3C37E]"
                        aria-label="Room host"
                      />
                    )}
                  </div>

                  <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                    Rating: {player.eloRating ?? "—"}
                  </p>
                </div>

                {/* Ready / Not Ready */}
                <button
                  type="button"
                  disabled={
                    !isCurrentUser || room.status !== "waiting" || readyLoading || starting
                  }
                  onClick={() => toggleReady(player.id)}
                  aria-pressed={isCurrentUser ? isReady : undefined}
                  className={`
                      flex min-h-10 min-w-[92px] shrink-0
                      items-center justify-center gap-1.5
                      rounded-lg border px-3 text-xs
                      font-medium transition-colors sm:text-sm
                      ${
                        isReady
                          ? "border-brand bg-brand text-primary-foreground"
                          : "border-foreground/40 bg-surface text-foreground"
                      }
                      ${
                        isCurrentUser &&
                        room.status === "waiting" &&
                        !readyLoading && !starting
                          ? "cursor-pointer hover:border-primary"
                          : "cursor-default"
                      }
                      disabled:cursor-not-allowed
                    `}
                >
                  {isCurrentUser && readyLoading ? (
                    "Updating..."
                  ) : isReady ? (
                    <>
                      Ready
                      <Check size={16} />
                    </>
                  ) : (
                    "Not Ready"
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="my-8 h-px bg-border" />

        {/* Start Race */}
        {isHost && (
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              disabled={!canStart || starting || leaving || saving || readyLoading}
              aria-busy={starting}
              onClick={handleStartRace}
              className="flex h-[54px] w-full max-w-[360px] items-center justify-center rounded-[10px] bg-brand px-6 text-base font-semibold text-primary-foreground transition-colors hover:enabled:bg-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              {starting ? "Starting..." : "Start Race"}
            </button>

            {!canStart && !starting && (
              <p className="flex items-center gap-2 text-center text-sm text-muted-foreground">
                <Info size={16} className="shrink-0" />
                {room.status !== "waiting"
                  ? "This room is no longer waiting to start."
                  : players.length < 2
                    ? "At least two players are required to start."
                    : "All players must be ready to start."}
              </p>
            )}
          </div>
        )}

        {!isHost && (
          <p className="text-center text-sm text-muted-foreground">
            Waiting for the host to start the race...
          </p>
        )}
      </div>

      {currentUserId !== null && (
        <RoomChat key={`${room.roomId}:${currentUserId}`} roomId={room.roomId} currentUserId={currentUserId} />
      )}

      {/* Invite Friends modal — based on the Figma Private Race design. */}
      {showInvite && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 p-4 backdrop-blur-[5px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowInvite(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invite-friends-title"
            className="flex max-h-[min(636px,90dvh)] w-full max-w-[540px] flex-col overflow-hidden rounded-[20px] border border-[#354F52] bg-[#1D3438] shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between gap-4 px-6 pb-3 pt-5 sm:px-9 sm:pt-6">
              <h2
                id="invite-friends-title"
                className="text-[27px] font-normal text-[#D8E5CF] sm:text-[34px]"
              >
                Invite Friends
              </h2>
              <button
                type="button"
                onClick={() => setShowInvite(false)}
                aria-label="Close invite friends"
                className="flex size-10 shrink-0 items-center justify-center rounded-lg text-[#D8E5CF] transition-colors hover:bg-white/10"
              >
                <X size={26} strokeWidth={1.5} />
              </button>
            </div>

            {inviteError && (
              <div role="alert" className="mx-6 mb-3 flex items-start gap-2 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-300 sm:mx-9">
                <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span className="flex-1">{inviteError}</span>
                <button type="button" onClick={() => setFriendsRetry((value) => value + 1)} className="shrink-0 font-medium underline">
                  Retry
                </button>
              </div>
            )}

            <p className="shrink-0 px-6 pb-3 text-sm text-muted-foreground sm:px-9">
              Only online friends can receive new room invitations.
            </p>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-1 sm:px-9 sm:pb-8">
              {inviteLoading ? (
                <p className="py-12 text-center text-muted-foreground">
                  Loading friends...
                </p>
              ) : inviteError ? null : availableFriends.length === 0 ? (
                <p className="py-12 text-center text-muted-foreground">
                  No friends available to invite.
                </p>
              ) : (
                <div className="divide-y divide-[#354F52]/70">
                  {availableFriends.map((friend) => {
                      const avatarColor =
                        avatarColors[(friend.userId - 1) % avatarColors.length];

                      return (
                        <div
                          key={friend.userId}
                          className="flex min-h-[100px] items-center gap-3 py-3 sm:gap-4"
                        >
                          <FriendAvatar
                            friend={friend}
                            className={`size-12 shrink-0 text-2xl font-normal text-[#14282C] sm:size-16 sm:text-[34px] ${avatarColor}`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-lg font-normal text-[#D8E5CF] sm:text-[24px]">
                              {friend.username}
                            </p>
                            <p className="text-sm text-[#898989] sm:text-lg">
                              Rating: {friend.eloRating ?? "—"}
                            </p>
                            <p className="mt-1 text-xs sm:text-sm">
                              <FriendPresence isOnline={friend.isOnline} />
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void handleInviteFriend(friend.userId)
                            }
                            disabled={friend.isOnline !== true || inviteBusyId !== null || !isHost || room.status !== "waiting" || players.length >= config.maxPlayers}
                            className="inline-flex h-11 min-w-[90px] shrink-0 items-center justify-center rounded-[10px] border border-[#84A98C] bg-[#14282C] px-3 text-sm font-medium text-[#D8E5CF] transition-colors hover:bg-[#284447] disabled:cursor-not-allowed disabled:opacity-50 sm:h-[54px] sm:min-w-[120px] sm:text-base"
                          >
                            {inviteBusyId === friend.userId ? "Sending..." :
                              friend.isOnline === true ? "Invite" :
                              friend.isOnline === false ? "Offline" : "Unavailable"}
                          </button>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Configuration modal - existing functionality */}
      {showConfig && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="room-config-title"
            aria-busy={saving}
            className="max-h-[90dvh] w-full max-w-[600px] overflow-y-auto rounded-[35px] border border-border bg-surface p-5 sm:p-8"
          >
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2
                id="room-config-title"
                className="text-xl font-semibold text-foreground"
              >
                {isHost ? "Edit Configuration" : "Room Configuration"}
              </h2>

              <button
                type="button"
                onClick={closeConfig}
                disabled={saving}
                aria-label="Close configuration"
                className="flex size-9 items-center justify-center rounded-lg text-foreground hover:bg-border disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={22} />
              </button>
            </div>

            {saveError && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300">
                <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{saveError}</span>
              </div>
            )}

            <fieldset disabled={saving} className="min-w-0 disabled:opacity-60">
              <RoomConfigForm
                mode={isHost ? "edit" : "view"}
                initialConfig={config}
                currentPlayers={players.length}
                saving={saving}
                onSave={handleSave}
              />
            </fieldset>
          </div>
        </div>
      )}
    </section>
  );
}
