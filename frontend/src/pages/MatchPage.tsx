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
    race.leaveRace();
    if (roomId != null) {
      navigate(`/room/${roomId}`, { replace: true, state: { exitedMatchId: sessionId } });
    } else {
      navigate("/", { replace: true });
    }
  };

  if (race.aborted) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 py-10 text-center text-[#cad2c5]">
        <p role="alert">The match was aborted.</p>
        <button
          type="button"
          onClick={onExit}
          className="min-w-[130px] cursor-pointer rounded-[14px] bg-[#354f52] px-6 py-3 font-bold transition-colors hover:bg-[#466569] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#bae4b6]"
        >
          Leave Race
        </button>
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
