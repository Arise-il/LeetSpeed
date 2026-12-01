
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import RoomConfigForm from "../components/private-room/RoomConfigForm";
import { createRoom, getActiveRoom, leaveRoom } from "../services/roomApi";
import { getErrorMessage } from "../services/apiError";

import type { RoomConfig } from "../types/room";

export default function PrivateRacePage() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [checkingRoom, setCheckingRoom] = useState(true);
  const [activeRoomId, setActiveRoomId] = useState<number | null>(null);
  const [leavingRoom, setLeavingRoom] = useState(false);
  const [roomCheckError, setRoomCheckError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submittingRef = useRef(false);
  const leavingRef = useRef(false);

  // Back navigation does not leave the room. Recover membership on return.
  useEffect(() => {
    let cancelled = false;
    async function checkRoom() {
      try {
        const { roomId } = await getActiveRoom();
        if (!cancelled) {
          setActiveRoomId(roomId);
          setRoomCheckError(null);
        }
      } catch (err) {
        if (!cancelled) setRoomCheckError(getErrorMessage(err));
      } finally {
        if (!cancelled) setCheckingRoom(false);
      }
    }
    void checkRoom();
    return () => { cancelled = true; };
  }, []);

  async function handleLeaveExistingRoom() {
    if (activeRoomId === null || leavingRef.current) return;

    leavingRef.current = true;
    setLeavingRoom(true);
    setRoomCheckError(null);
    try {
      await leaveRoom(activeRoomId);
      setActiveRoomId(null);
    } catch (err) {
      setRoomCheckError(getErrorMessage(err));
    } finally {
      leavingRef.current = false;
      setLeavingRoom(false);
    }
  }

  async function handleCreateRoom(config: RoomConfig) {
    if (submittingRef.current || checkingRoom || leavingRoom || activeRoomId !== null || roomCheckError) return;

    submittingRef.current = true;
    setLoading(true);
    setError(null);

    try {
      // Recheck on submit in case another tab/device joined a room.
      const { roomId } = await getActiveRoom();
      if (roomId !== null) {
        setActiveRoomId(roomId);
        return;
      }

      const room = await createRoom(config);
      navigate(`/room/${room.roomId}`);
    } catch (err) {
      // Recover gracefully if a competing request created/joined a room.
      try {
        const { roomId } = await getActiveRoom();
        if (roomId !== null) {
          setActiveRoomId(roomId);
          return;
        }
      } catch {
        // Preserve the original error.
      }
      setError(getErrorMessage(err));
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  }

  return (
    <section className="h-full w-full overflow-y-auto overflow-x-hidden">
      <div className="mx-auto grid min-h-full max-w-[1470px] grid-cols-1 items-center gap-8 px-4 py-4 sm:px-8 xl:grid-cols-[1fr_minmax(0,600px)_1fr]">

        {/* Left decoration */}
        <div
          aria-hidden="true"
          className="hidden justify-self-start xl:block"
        >
          <div className="text-[32px] font-light leading-[1.3]">
            <p className="text-foreground">Type</p>
            <p className="text-brand">together.</p>
            <p className="text-foreground">Go</p>
            <p className="text-brand">further.</p>
          </div>

          <div className="mt-5 h-0.5 w-12 bg-brand" />
        </div>

        {/* Create Room form */}
        <div className="w-full max-w-[600px] justify-self-center">
          <div className="mb-4 text-center">
            <h1 className="text-3xl font-normal text-foreground sm:text-4xl">
              Create a{" "}
              <span className="text-brand">
                Private Race
              </span>
            </h1>

            <p className="mt-2 text-sm text-muted-foreground">
              Customize your race and invite your friends.
            </p>
          </div>

          <div
            aria-busy={loading || checkingRoom || leavingRoom}
            className="rounded-[35px] border border-border bg-surface p-5 sm:p-8 lg:p-10"
          >
            {checkingRoom && (
              <p role="status" className="mb-4 text-center text-sm text-muted-foreground">
                Checking your active room...
              </p>
            )}

            {activeRoomId !== null && (
              <div className="mb-5 rounded-xl border border-brand/50 bg-background/30 p-4">
                <p className="font-semibold text-foreground">You're already in a room</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Return to room #{activeRoomId}, or leave it before creating another.
                  If you're the host, leaving may close the room for everyone.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={leavingRoom}
                    onClick={() => navigate(`/room/${activeRoomId}`)}
                    className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
                  >
                    Return to Room
                  </button>
                  <button
                    type="button"
                    disabled={leavingRoom}
                    onClick={() => void handleLeaveExistingRoom()}
                    className="rounded-lg border border-red-500/60 px-4 py-2 text-sm text-red-300 disabled:opacity-50"
                  >
                    {leavingRoom ? "Leaving..." : "Leave Current Room"}
                  </button>
                </div>
              </div>
            )}

            {roomCheckError && (
              <p role="alert" className="mb-4 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-400">
                Could not verify your active room: {roomCheckError}
              </p>
            )}

            <fieldset
              disabled={loading || checkingRoom || leavingRoom || activeRoomId !== null || roomCheckError !== null}
              className="min-w-0 disabled:opacity-60"
            >
              <RoomConfigForm
                mode="create"
                saving={loading}
                onSave={handleCreateRoom}
              />
            </fieldset>

            {/* Loading message */}
            {loading && (
              <p
                role="status"
                className="mt-4 text-center text-sm text-muted-foreground"
              >
                Creating your room...
              </p>
            )}

            {/*API error */}
            {error && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-400"
              >
                {error}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
