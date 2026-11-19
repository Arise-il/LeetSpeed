
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import RoomConfigForm from "../components/private-room/RoomConfigForm";
import { createRoom } from "../services/roomApi";
import { getErrorMessage } from "../services/apiError";

import type { RoomConfig } from "../types/room";

export default function PrivateRacePage() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submittingRef = useRef(false);

  async function handleCreateRoom(config: RoomConfig) {
    if (submittingRef.current) return;

    submittingRef.current = true;
    setLoading(true);
    setError(null);

    try {
      const room = await createRoom(config);

      navigate(`/room/${room.roomId}`);
    } catch (err) {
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
            aria-busy={loading}
            className="rounded-[35px] border border-border bg-surface p-5 sm:p-8 lg:p-10"
          >
            <fieldset
              disabled={loading}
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
