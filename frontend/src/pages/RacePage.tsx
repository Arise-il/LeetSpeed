import { useEffect, useRef } from "react";
import { useRace } from "../hooks/useRace";
import RaceLane from "../components/race/RaceLane";
import RaceTextDisplay from "../components/race/RaceTextDisplay";
import RaceResultsModal from "../components/race/RaceResultsModal";
import bolt from "../assets/race/bolt.png";
import signal from "../assets/race/signal.png";
import accuracyIcon from "../assets/race/accuracy.png";
import timer from "../assets/race/timer.png";

export interface RacePageProps {
  onExit: () => void;
}

export default function RacePage({ onExit }: RacePageProps) {
  return <RaceView race={useRace()} onExit={onExit} />;
}

export type RaceViewState = Pick<
  ReturnType<typeof useRace>,
  | "error"
  | "retry"
  | "started"
  | "ended"
  | "waiting"
  | "remaining"
  | "countdown"
  | "players"
  | "typed"
  | "blocked"
  | "textComplete"
  | "self"
  | "accuracy"
  | "mistakes"
  | "resultsReady"
  | "place"
  | "ranked"
> & {
  room: { selfId: string; settings: { text: string } } | null;
  changeText: (value: string, deleteWord?: boolean) => void;
  inputLocked?: boolean;
};

export function RaceView({
  race,
  onExit,
}: RacePageProps & { race: RaceViewState }) {
  const pageRef = useRef<HTMLElement>(null);
  const canType = race.started && !race.ended && !race.inputLocked;

  // Focus the existing typing input as soon as the countdown ends.
  useEffect(() => {
    if (canType) {
      pageRef.current
        ?.querySelector("textarea")
        ?.focus({ preventScroll: true });
    }
  }, [canType]);

  if (!race.room) {
    return (
      <div className="flex min-h-[60vh] w-full flex-1 flex-col items-center justify-center gap-5 px-6 py-10 text-center text-[#cad2c5]">
        <p
          role={race.error ? "alert" : "status"}
          className="max-w-md break-words"
        >
          {race.error || "Loading room…"}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4">
          {race.error && (
            <button
              type="button"
              onClick={race.retry}
              className="cursor-pointer rounded-xl bg-[#354f52] px-6 py-3 font-semibold"
            >
              Retry
            </button>
          )}

          <button
            type="button"
            onClick={onExit}
            className="cursor-pointer rounded-xl border border-[#354f52] px-6 py-3 font-semibold"
          >
            Leave Race
          </button>
        </div>
      </div>
    );
  }
  const settings = race.room.settings;
  const seconds = Math.ceil(race.remaining);
  const time = `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  return (
    <main
      ref={pageRef}
      className="mx-auto flex h-full min-h-[560px] w-full max-w-[1366px] flex-col gap-5 rounded-[35px] border border-[#354f52] bg-[#1d3438] px-[30px] py-[22px] text-white [font-family:Inter,Arial,sans-serif] [&_*]:box-border [&_button]:cursor-pointer [&_button]:border-0 [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-[#bae4b6] [&_button:focus-visible]:outline-offset-4 max-[900px]:gap-4 max-[900px]:rounded-[26px] max-[900px]:p-[18px] max-[580px]:min-h-[780px] max-[580px]:gap-[14px] max-[580px]:rounded-[22px] max-[580px]:px-[10px] max-[580px]:py-[14px] [@media(min-width:581px)_and_(max-height:900px)]:min-h-[650px] [@media(min-width:581px)_and_(max-height:900px)]:gap-[14px] [@media(min-width:581px)_and_(max-height:900px)]:py-4"
    >
      {race.error && (
        <p role="alert" className="shrink-0 text-sm text-[#f56f6f]">
          {race.error} Updates will retry automatically. You can leave and
          re-enter if the session expired.
        </p>
      )}
      <header className="flex shrink-0 items-center justify-between gap-3 [@media(min-width:581px)_and_(max-height:900px)]:h-16">
        <div className="flex items-center gap-[18px] [&>img]:h-[73px] [&>img]:w-[60px] [&>img]:object-contain [&_h1]:mb-[9px] [&_h1]:text-[clamp(24px,2.2vw,36px)] [&_h1]:font-semibold [&_h1]:text-[#bae4b6] [&_p]:text-[clamp(14px,1.2vw,20px)] [&_p]:text-[#aeacac] max-[580px]:gap-[5px] max-[580px]:[&>img]:h-[45px] max-[580px]:[&>img]:w-7 max-[580px]:[&_h1]:text-[22px] max-[580px]:[&_p]:text-xs [@media(min-width:581px)_and_(max-height:900px)]:[&>img]:h-[60px]">
          <img src={bolt} alt="" />
          <div>
            <h1>the race is on!</h1>
            <p>Type the text below</p>
          </div>
        </div>
        <div className="flex items-center gap-[18px] [&>img]:size-[74px] [&>img]:object-contain [&_span]:mb-[5px] [&_span]:block [&_span]:text-center [&_span]:text-[clamp(18px,1.8vw,30px)] [&_span]:text-[#bae4b6] [&_strong]:block [&_strong]:text-center [&_strong]:text-[clamp(18px,1.8vw,30px)] max-[900px]:[&>img]:size-[55px] max-[580px]:gap-[3px] max-[580px]:[&>img]:h-10 max-[580px]:[&>img]:w-8 max-[580px]:[&_span]:text-sm max-[580px]:[&_strong]:text-sm [@media(min-width:581px)_and_(max-height:900px)]:[&>img]:h-[60px]">
          <img src={timer} alt="" />
          <div>
            <span>
              {race.waiting
                ? "Waiting"
                : race.countdown !== null
                  ? "Starting in"
                  : "Time Left"}
            </span>
            <strong>
              {race.waiting
                ? "…"
                : race.countdown !== null
                  ? race.countdown
                  : time}
            </strong>
          </div>
        </div>
      </header>
      <div className="flex shrink-0 flex-col gap-[10px] [@media(min-width:581px)_and_(max-height:900px)]:gap-2">
        {race.players.map((p) => (
          <RaceLane key={p.id} player={p} isSelf={p.id === race.self?.id} />
        ))}
      </div>
      <RaceTextDisplay
        text={settings.text}
        typed={race.typed}
        onChange={race.changeText}
        finished={!canType}
      />
      <p
        id="race-instructions"
        className="-my-[10px] shrink-0 text-center text-xs text-[#aeacac] max-[580px]:-my-1 max-[580px]:text-[10px]"
        role="status"
      >
        {race.waiting
          ? "Waiting for the server to start the race…"
          : race.countdown !== null
            ? "Get ready..."
            : race.ended
              ? "Time is up. Waiting for final results…"
              : race.blocked
                ? "Press Backspace to remove the incorrect character. Typing while blocked counts as a mistake."
                : race.textComplete
                  ? race.inputLocked
                    ? "Text complete. Waiting for the other players…"
                    : "Text complete. You can use Backspace to correct it until time runs out."
                  : "Use Backspace to correct a mistake before continuing."}
      </p>
      <footer className="flex shrink-0 items-center gap-5 max-[580px]:flex-wrap max-[580px]:gap-[10px] max-[580px]:[&>button]:flex-1 max-[580px]:[&>button]:p-[10px] [@media(min-width:581px)_and_(max-height:900px)]:min-h-12">
        <div className="mr-auto flex gap-7 [&>div]:flex [&>div]:items-center [&>div]:gap-3 [&_img]:h-[45px] [&_img]:w-10 [&_img]:object-contain [&_strong]:block [&_strong]:text-center [&_strong]:text-[23px] [&_small]:mt-[6px] [&_small]:block [&_small]:text-center [&_small]:text-xs [&_small]:text-[#aeacac] max-[900px]:gap-[18px] max-[900px]:[&_img]:h-9 max-[900px]:[&_img]:w-7 max-[900px]:[&_strong]:text-lg max-[580px]:m-0 max-[580px]:w-full max-[580px]:justify-between max-[580px]:gap-[15px] max-[580px]:[&>div]:gap-[5px] max-[580px]:[&_img]:h-[30px] max-[580px]:[&_img]:w-[23px] max-[580px]:[&_strong]:text-[17px] max-[580px]:[&_small]:text-[10px] [@media(min-width:581px)_and_(max-height:900px)]:[&_img]:h-9">
          <div>
            <img src={bolt} alt="" />
            <span>
              <strong>{race.self?.wpm ?? 0}</strong>
              <small>WPM</small>
            </span>
          </div>
          <div>
            <img src={signal} alt="" />
            <span>
              <strong>{race.accuracy.toFixed(1)}%</strong>
              <small>accuracy</small>
            </span>
          </div>
          <div>
            <img src={accuracyIcon} alt="" />
            <span>
              <strong className="text-[#e3827e]">{race.mistakes}</strong>
              <small>mistakes</small>
            </span>
          </div>
        </div>
        <button
          className="min-w-[200px] rounded-[14px] bg-[#354f52] px-[26px] py-[14px] font-bold text-[#cad2c5] max-[900px]:min-w-[130px] max-[900px]:px-[18px] max-[900px]:py-3"
          onClick={onExit}
        >
          Leave Race
        </button>
      </footer>
      {race.resultsReady && (
        <RaceResultsModal
          selfId={race.room.selfId}
          place={race.place}
          players={race.ranked}
          onExit={onExit}
        />
      )}
    </main>
  );
}
