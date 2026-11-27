
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Plus, Users, X } from "lucide-react";
import { joinRoom } from "../../../services/roomApi";
import { getErrorMessage } from "../../../services/apiError";

type PrivateRaceModalProps = {
  onClose: () => void;
};

export default function PrivateRaceModal({
  onClose,
}: PrivateRaceModalProps) {
  const navigate = useNavigate();

  const [step, setStep] = useState<"choose" | "join">("choose");
  const [roomCode, setRoomCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const activeRef = useRef(true);
  const submittingRef = useRef(false);

  useEffect(() => {
    activeRef.current = true;

    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    dialogRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submittingRef.current) {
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
  }, [onClose]);

  async function handleJoin(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) return;

    const code = roomCode.trim().toUpperCase();

    if (!code) {
      setError("Please enter a room code.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setError(null);

    try {
      const room = await joinRoom(code);

      if (!activeRef.current) return;

      onClose();
      navigate(`/room/${room.roomId}`);
    } catch (err) {
      if (activeRef.current) {
        setError(getErrorMessage(err));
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
          !loading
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
        {step === "choose" ? (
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
                onClick={() => {
                  onClose();
                  navigate("/race/private/create");
                }}
                className="flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-secondary p-3 text-center transition-colors hover:bg-accent"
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
                onClick={() => setStep("join")}
                className="flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-secondary p-3 text-center transition-colors hover:bg-accent"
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
                disabled={loading}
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
                disabled={loading}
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
                disabled={loading}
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
                <p
                  id="room-error"
                  role="alert"
                  className="text-sm text-red-400"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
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
