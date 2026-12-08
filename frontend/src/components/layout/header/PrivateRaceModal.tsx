
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Info, LogOut, Plus, Users, X } from "lucide-react";
import { getActiveRoom, joinRoom, leaveRoom } from "../../../services/roomApi";
import { ApiError, getErrorMessage } from "../../../services/apiError";
import { useToast } from "../../../hooks/useToast";

type PrivateRaceModalProps = {
  onClose: () => void;
};

const joinFormErrorCodes = new Set([
  "INVALID_ROOM_CODE",
  "ROOM_NOT_FOUND",
  "ROOM_FULL",
  "ROOM_NOT_WAITING",
  "ROOM_NOT_JOINABLE",
]);

export default function PrivateRaceModal({
  onClose,
}: PrivateRaceModalProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [step, setStep] = useState<"choose" | "join">("choose");
  const [roomCode, setRoomCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkingRoom, setCheckingRoom] = useState(true);
  const [roomCheckFailed, setRoomCheckFailed] = useState(false);
  const [activeRoomId, setActiveRoomId] = useState<number | null>(null);
  const [leavingRoom, setLeavingRoom] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const activeRef = useRef(true);
  const submittingRef = useRef(false);
  const leavingRef = useRef(false);
  const roomCheckRequestRef = useRef(0);

  const checkActiveRoom = useCallback(async () => {
    const requestId = ++roomCheckRequestRef.current;
    const isCurrent = () => activeRef.current && requestId === roomCheckRequestRef.current;

    setCheckingRoom(true);
    setRoomCheckFailed(false);

    try {
      const { roomId } = await getActiveRoom();
      if (isCurrent()) setActiveRoomId(roomId);
    } catch (err) {
      if (!isCurrent()) return;
      setRoomCheckFailed(true);
      showToast({
        kind: "error",
        title: "Unable to check your active room",
        message: getErrorMessage(err),
      });
    } finally {
      if (isCurrent()) setCheckingRoom(false);
    }
  }, [showToast]);

  useEffect(() => {
    activeRef.current = true;

    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    dialogRef.current?.focus();

    void checkActiveRoom();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submittingRef.current && !leavingRef.current) {
        onClose();
      }

      if (event.key === "Tab" && dialogRef.current) {
        const elements = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            "button:not([disabled]), input:not([disabled]), a[href]",
          ),
        );

        const first = elements[0];
        const last = elements[elements.length - 1];

        if (!first || !last) return;

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      activeRef.current = false;
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus.current?.focus();
    };
  }, [onClose, checkActiveRoom]);

  useEffect(() => {
    if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) {
      dialogRef.current.focus();
    }
  }, [activeRoomId]);

  async function handleLeaveExistingRoom() {
    if (activeRoomId === null || leavingRef.current || submittingRef.current) return;

    leavingRef.current = true;
    setLeavingRoom(true);
    setError(null);
    try {
      await leaveRoom(activeRoomId);
      if (activeRef.current) {
        setActiveRoomId(null);
        setStep("choose");
        setRoomCode("");
        showToast({
          kind: "success",
          title: "Room left",
          message: "You have left your previous room.",
        });
      }
    } catch (err) {
      if (activeRef.current) {
        showToast({
          kind: "error",
          title: "Unable to leave room",
          message: getErrorMessage(err),
        });
      }
    } finally {
      leavingRef.current = false;
      if (activeRef.current) setLeavingRoom(false);
    }
  }

  async function handleJoin(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current || checkingRoom || roomCheckFailed || leavingRoom || activeRoomId !== null) return;

    const code = roomCode.trim().toUpperCase();

    if (!code) {
      setError("Please enter a room code.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setError(null);

    let joinAttempted = false;

    try {
      // Recheck in case membership changed in another tab after opening the modal.
      const { roomId } = await getActiveRoom();
      if (!activeRef.current) return;
      if (roomId !== null) {
        setActiveRoomId(roomId);
        return;
      }

      joinAttempted = true;
      const room = await joinRoom(code);

      if (!activeRef.current) return;

      onClose();
      navigate(`/room/${room.roomId}`);
    } catch (err) {
      if (activeRef.current) {
        // A concurrent create/join may have established membership.
        try {
          const { roomId } = await getActiveRoom();
          if (!activeRef.current) return;
          if (roomId !== null) {
            setActiveRoomId(roomId);
            return;
          }
        } catch {
          // Keep original error if membership lookup fails.
        }
        if (!activeRef.current) return;

        if (
          joinAttempted &&
          err instanceof ApiError &&
          err.status < 500 &&
          joinFormErrorCodes.has(err.code)
        ) {
          setError(getErrorMessage(err));
        } else {
          showToast({
            kind: "error",
            title: joinAttempted
              ? "Unable to join room"
              : "Unable to check your active room",
            message: getErrorMessage(err),
          });
        }
      }
    } finally {
      submittingRef.current = false;

      if (activeRef.current) {
        setLoading(false);
      }
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !loading && !leavingRoom
        ) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="private-race-title"
        tabIndex={-1}
        className="max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-2xl border border-border bg-background p-5 text-foreground shadow-2xl outline-none sm:p-6"
      >
        {checkingRoom && (
          <p role="status" className="mb-4 text-sm text-muted-foreground">
            Checking your active room...
          </p>
        )}

        {roomCheckFailed && (
          <button
            type="button"
            onClick={() => void checkActiveRoom()}
            className="mb-4 rounded-lg border border-secondary px-3 py-2 text-sm hover:bg-accent"
          >
            Retry room check
          </button>
        )}

        {activeRoomId !== null ? (
          <>
            <div className="flex justify-end">
              <button
                type="button"
                aria-label="Close dialog"
                disabled={leavingRoom || loading}
                onClick={onClose}
                className="cursor-pointer rounded-lg p-2 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-6 flex flex-col items-center gap-3 text-center">
              <div className="flex size-16 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary">
                <Users size={32} aria-hidden="true" />
              </div>
              <h2 id="private-race-title" className="text-2xl font-semibold">
                You're already in a room
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Return to your current room or leave it before creating or joining another one.
              </p>
            </div>

            <div className="mb-6 flex items-start gap-3 rounded-xl border border-border bg-accent/50 p-4 text-sm text-muted-foreground">
              <Info size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
              <p>If you're the host, leaving may close the room for everyone.</p>
            </div>

            <div className="space-y-3" aria-busy={leavingRoom}>
              <button
                type="button"
                disabled={leavingRoom || loading || checkingRoom || roomCheckFailed}
                onClick={() => {
                  onClose();
                  navigate(`/room/${activeRoomId}`);
                }}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground transition-colors hover:bg-brand disabled:cursor-not-allowed disabled:opacity-50"
              >
                Return to Room
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={leavingRoom || loading || checkingRoom || roomCheckFailed}
                onClick={() => void handleLeaveExistingRoom()}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-red-500/60 px-4 py-3 font-medium text-red-300 transition-colors hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LogOut size={18} aria-hidden="true" />
                {leavingRoom ? "Leaving..." : "Leave Current Room"}
              </button>
            </div>
          </>
        ) : step === "choose" ? (
          <>
            <div className="mb-2 flex items-center justify-between">
              <h2
                id="private-race-title"
                className="text-2xl font-semibold"
              >
                Private Race
              </h2>

              <button
                type="button"
                aria-label="Close dialog"
                onClick={onClose}
                className="cursor-pointer rounded-lg p-2 hover:bg-accent"
              >
                <X size={20} />
              </button>
            </div>

            <p className="mb-6 text-sm text-muted-foreground">
              Play with your friends using a private room.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={checkingRoom || roomCheckFailed || leavingRoom || activeRoomId !== null}
                onClick={() => {
                  onClose();
                  navigate("/race/private/create");
                }}
                className="flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-secondary p-3 text-center transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus
                  size={36}
                  className="rounded-full border border-primary p-1 text-primary"
                />

                <span className="font-medium">
                  Create Room
                </span>

                <span className="text-xs text-muted-foreground">
                  Create a new room and invite your friends.
                </span>

                <ArrowRight
                  size={19}
                  className="text-primary"
                />
              </button>

              <button
                type="button"
                disabled={checkingRoom || roomCheckFailed || leavingRoom || activeRoomId !== null}
                onClick={() => setStep("join")}
                className="flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-secondary p-3 text-center transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Users
                  size={36}
                  className="text-primary"
                />

                <span className="font-medium">
                  Join Room
                </span>

                <span className="text-xs text-muted-foreground">
                  Enter a room code to join a race.
                </span>

                <ArrowRight
                  size={19}
                  className="text-primary"
                />
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mb-6 flex items-center justify-between">
              <button
                type="button"
                disabled={loading || leavingRoom}
                onClick={() => {
                  setStep("choose");
                  setError(null);
                }}
                className="flex cursor-pointer items-center gap-2 text-sm hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowLeft size={18} />
                Back
              </button>

              <button
                type="button"
                aria-label="Close dialog"
                disabled={loading || leavingRoom}
                onClick={onClose}
                className="cursor-pointer rounded-lg p-2 hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-6 flex flex-col items-center gap-3 text-center">
              <Users
                size={42}
                className="text-primary"
              />

              <h2
                id="private-race-title"
                className="text-2xl font-semibold"
              >
                Join a Room
              </h2>

              <p className="text-sm text-muted-foreground">
                Enter the room code shared by your friend.
              </p>
            </div>

            <form
              onSubmit={handleJoin}
              className="space-y-4"
            >
              <label
                htmlFor="room-code"
                className="sr-only"
              >
                Room code
              </label>

              <input
                id="room-code"
                autoFocus
                type="text"
                value={roomCode}
                disabled={loading || leavingRoom || checkingRoom || roomCheckFailed || activeRoomId !== null}
                onChange={(event) => {
                  setRoomCode(event.target.value);
                  setError(null);
                }}
                placeholder="Enter room code"
                aria-invalid={Boolean(error)}
                aria-describedby={
                  error ? "room-error" : undefined
                }
                className="w-full rounded-xl border border-secondary bg-accent px-4 py-3 text-foreground outline-none placeholder:text-muted-foreground focus:border-primary disabled:opacity-60"
              />

              {error && (
                <p id="room-error" role="alert" className="text-sm text-red-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || leavingRoom || checkingRoom || roomCheckFailed || activeRoomId !== null}
                className="w-full cursor-pointer rounded-xl bg-primary py-3 font-semibold text-primary-foreground transition-colors hover:bg-brand disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Joining..." : "Join Room"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
