import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useSocketRace } from "../hooks/useSocketRace";
import { RaceView } from "./RacePage";

function ActiveMatch({ sessionId }: { sessionId: number }) {
  const navigate = useNavigate();
  const location = useLocation();
  const race = useSocketRace(sessionId);
  const entryRoomId = (location.state as { roomId?: number } | null)?.roomId;
  const roomId = race.roomId === undefined ? entryRoomId : race.roomId;
  const onExit = () => {
    if (roomId != null) {
      navigate(`/room/${roomId}`, { replace: true, state: { exitedMatchId: sessionId } });
    } else {
      navigate("/", { replace: true });
    }
  };

  if (race.aborted) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 text-[#cad2c5]">
        <p role="alert">The match was aborted.</p>
        <button type="button" onClick={onExit}>Leave Race</button>
      </div>
    );
  }
  return <RaceView race={race} onExit={onExit} />;
}

export default function MatchPage() {
  const sessionId = Number(useParams().matchId);
  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
    return <p role="alert">Invalid match ID.</p>;
  }
  return <ActiveMatch key={sessionId} sessionId={sessionId} />;
}
