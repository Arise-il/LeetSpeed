
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Crown, Eye, Settings2, X } from "lucide-react";

import RoomConfigForm from "../components/private-room/RoomConfigForm";
import { getRoom, updateRoom } from "../services/roomApi";
import { getErrorMessage } from "../services/apiError";
import { useAuth } from "../context/AuthContext";

import type { Room, RoomConfig } from "../types/room";

const avatarColors = [
  "bg-[#84A98C]",
  "bg-[#F29A9D]",
  "bg-[#F2C66D]",
  "bg-[#A9A0E8]",
];

export default function RoomPage() {
  const { roomId } = useParams();

  const { user, authLoading, userLoading } = useAuth();
  const currentUserId = user?.id ?? null;

  const [room, setRoom] = useState<Room | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const savingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    if (authLoading || userLoading) {
      return;
    }

    async function loadRoom() {
      setLoading(true);
      setError(null);
      setRoom(null);

      try {
        const id = Number(roomId);

        if (!roomId || !Number.isSafeInteger(id) || id <= 0) {
          throw new Error("Invalid room ID");
        }

        if (currentUserId === null) {
          throw new Error("You must sign in first");
        }

        const data = await getRoom(id);

        if (!cancelled) {
          setRoom(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err));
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
  }, [roomId, currentUserId, authLoading, userLoading]);

  function toggleReady(playerId: number) {
    if (playerId !== currentUserId) return;

    // Later: I replace it with Ready / Not Ready API.
    setRoom((previous) => {
      if (!previous || previous.status !== "waiting") {
        return previous;
      }

      return {
        ...previous,
        players: previous.players.map((player) =>
          player.id === playerId
            ? { ...player, isReady: !player.isReady }
            : player,
        ),
      };
    });
  }

  async function handleSave(updatedConfig: RoomConfig) {
    if (
      !room ||
      room.ownerId !== currentUserId ||
      savingRef.current
    ) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSaveError(null);

    try {
      const updatedRoom = await updateRoom(
        room.roomId,
        updatedConfig,
      );

      setRoom(updatedRoom);
      setShowConfig(false);
    } catch (err) {
      setSaveError(getErrorMessage(err));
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

  function handleStartRace() {
    if (!room) return;

    const isHost = room.ownerId === currentUserId;

    const canStart =
      room.status === "waiting" &&
      room.players.length >= 2 &&
      room.players.every((player) => player.isReady);

    if (!isHost || !canStart) return;

    // TODO: Call the backend Start Race API.
    console.log("Start Race requested");
  }

  if (loading || authLoading || userLoading) {
    return (
      <section className="flex h-full items-center justify-center">
        <p className="text-foreground">Loading room...</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="flex h-full items-center justify-center px-4">
        <p role="alert" className="text-center text-red-400">
          {error}
        </p>
      </section>
    );
  }

  if (!room) {
    return (
      <section className="h-full w-full min-w-0 overflow-y-auto px-4 py-6">
        <p className="text-foreground">Room not found.</p>
      </section>
    );
  }

  const { players, ownerId, config } = room;

  const isHost = ownerId === currentUserId;

  const canStart =
    room.status === "waiting" &&
    players.length >= 2 &&
    players.every((player) => player.isReady);

  return (
    <section className="h-full w-full min-w-0 overflow-y-auto px-4 py-6">
      <div className="mx-auto w-full max-w-[880px]">
        {/* Room heading */}
        <div className="mb-6 text-center">
          <h1 className="text-3xl text-foreground">
            Room <span className="text-brand">{room.roomCode}</span>
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Share this code with your friends to join
          </p>
        </div>

        {/* Players list */}
        <div className="overflow-hidden rounded-[17px] border border-border bg-surface">
          {Array.from(
            { length: config.maxPlayers },
            (_, index) => {
              const player = players[index];

              if (!player) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="flex min-h-[100px] items-center gap-4 border-b border-border px-5 py-3 last:border-b-0 sm:px-8"
                  >
                    <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-foreground/20 text-xl text-foreground">
                      +
                    </div>

                    <p className="flex-1 text-muted-foreground">
                      Empty slot
                    </p>

                    <p className="text-xs text-muted-foreground">
                      Waiting for a player...
                    </p>
                  </div>
                );
              }

              const isCurrentUser = player.id === currentUserId;
              const isPlayerHost = player.id === ownerId;
              const isReady = player.isReady;

              const avatarColor =
                avatarColors[
                  (player.id - 1) % avatarColors.length
                ];

              return (
                <div
                  key={player.id}
                  className="flex min-h-[100px] items-center gap-3 border-b border-border px-5 py-3 last:border-b-0 sm:gap-4 sm:px-8"
                >
                  {/* Avatar */}
                  <div
                    className={`flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full text-xl font-semibold text-primary-foreground ${avatarColor}`}
                  >
                    {player.avatarUrl ? (
                      <img
                        src={player.avatarUrl}
                        alt={`${player.name}'s avatar`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span>
                        {player.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  {/* Player information */}
                  <div className="min-w-0">
                    <p className="text-sm text-foreground sm:text-lg">
                      {player.name}

                      {isCurrentUser && (
                        <span className="text-[#E3C37E]">
                          {" "}(You)
                        </span>
                      )}
                    </p>

                    <p className="text-xs text-muted-foreground sm:text-sm">
                      {player.rating} rating
                    </p>
                  </div>

                  {/* Host badge */}
                  {isPlayerHost && (
                    <div className="flex shrink-0 items-center gap-2 rounded-[10px] border border-brand bg-background px-3 py-2 text-[#E3C37E]">
                      <Crown size={18} />
                      <span className="text-sm font-semibold">
                        Host
                      </span>
                    </div>
                  )}

                  {/* Ready / Not Ready */}
                  <button
                    type="button"
                    disabled={
                      !isCurrentUser ||
                      room.status !== "waiting"
                    }
                    onClick={() => toggleReady(player.id)}
                    aria-pressed={isReady}
                    className={`
                      ml-auto h-[48px] min-w-[85px]
                      shrink-0 rounded-[10px] border
                      px-3 text-sm font-medium
                      transition-colors sm:h-[60px]
                      sm:min-w-[140px] sm:text-lg
                      ${
                        isReady
                          ? "border-brand bg-brand text-primary-foreground"
                          : "border-brand bg-background text-foreground"
                      }
                      ${
                        isCurrentUser &&
                        room.status === "waiting"
                          ? "cursor-pointer hover:border-primary"
                          : "cursor-default"
                      }
                    `}
                  >
                    {isReady ? "Ready" : "Not Ready"}
                  </button>
                </div>
              );
            },
          )}
        </div>

        {/* Lobby actions */}
        <div
          className={`mt-6 grid gap-4 ${
            isHost ? "grid-cols-2" : "grid-cols-1"
          }`}
        >
          <button
            type="button"
            onClick={openConfig}
            className="flex h-[60px] items-center justify-center gap-2 rounded-[10px] border border-brand text-sm font-semibold text-foreground hover:bg-surface sm:text-lg"
          >
            {isHost ? (
              <Settings2 size={18} />
            ) : (
              <Eye size={18} />
            )}

            {isHost
              ? "Edit Configuration"
              : "View Configuration"}
          </button>

          {isHost && (
            <button
              type="button"
              disabled={!canStart}
              onClick={handleStartRace}
              className="h-[60px] rounded-[10px] bg-brand text-sm font-semibold text-primary-foreground transition-opacity hover:enabled:bg-primary disabled:cursor-not-allowed disabled:opacity-40 sm:text-lg"
            >
              Start Race
            </button>
          )}
        </div>
      </div>

      {/* Configuration modal */}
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
                {isHost
                  ? "Edit Configuration"
                  : "Room Configuration"}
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

            {/* User-friendly save error */}
            {saveError && (
              <p
                role="alert"
                className="mb-4 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-400"
              >
                {saveError}
              </p>
            )}

            {/* Disable form controls while saving */}
            <fieldset
              disabled={saving}
              className="min-w-0 disabled:opacity-60"
            >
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
