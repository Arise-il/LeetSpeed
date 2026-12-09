import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import RaceResultsModal from "../components/race/RaceResultsModal";
import { useAuth } from "../context/AuthContext";
import { matchResultPlayers, useSocketRace } from "../hooks/useSocketRace";
import { apiClient } from "../services/apiClient";
import { getErrorMessage, throwApiError } from "../services/apiError";
import type { MatchRank } from "../types/matchSocket";
import { RaceView } from "./RacePage";

interface MatchDetails {
  roomId: number;
  status?: string;
  ranking?: MatchRank[];
}

function isId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function ActiveMatch({ matchId, roomId, onExit }: { matchId: number; roomId: number; onExit: () => void }) {
  const race = useSocketRace(matchId, roomId);
  return <RaceView race={race} onExit={onExit} />;
}

function MatchRoute({ matchId, roomHint }: { matchId: number; roomHint?: number }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [details, setDetails] = useState<MatchDetails | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (roomHint) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await apiClient(`/api/matches/${matchId}`, { signal: controller.signal });
        if (!response.ok) await throwApiError(response);
        const result: MatchDetails = await response.json();
        if (!isId(result?.roomId)) throw new Error("The match response is missing its room ID.");
        if (!controller.signal.aborted) setDetails(result);
      } catch (error) {
        if (!controller.signal.aborted) setError(getErrorMessage(error));
      }
    }
    void load();
    return () => controller.abort();
  }, [matchId, retry, roomHint]);

  const onExit = () => navigate("/");
  const roomId = roomHint ?? details?.roomId;
  const aborted = details?.status?.toLowerCase() === "aborted";

  if (details?.ranking?.length && user) {
    const players = matchResultPlayers(details.ranking, user.id, new Map([[user.id, user.username]]));
    return <RaceResultsModal players={players} selfId={String(user.id)}
      place={players.findIndex(player => player.id === String(user.id)) + 1} onExit={onExit} />;
  }
  if (roomId && !aborted) return <ActiveMatch matchId={matchId} roomId={roomId} onExit={onExit} />;

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 text-[#cad2c5]">
      <p role={error || aborted ? "alert" : "status"}>
        {aborted ? "The match was aborted." : error || "Loading match…"}
      </p>
      {error && <button type="button" onClick={() => { setError(""); setRetry(n => n + 1); }}>Retry</button>}
      <button type="button" onClick={onExit}>Leave Race</button>
    </div>
  );
}

export default function MatchPage() {
  const matchId = Number(useParams().matchId);
  const state = useLocation().state as { roomId?: unknown } | null;
  if (!isId(matchId)) return <p role="alert">Invalid match ID.</p>;
  return <MatchRoute key={matchId} matchId={matchId} roomHint={isId(state?.roomId) ? state.roomId : undefined} />;
}
