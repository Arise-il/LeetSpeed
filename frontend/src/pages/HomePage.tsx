import { useCallback , useLayoutEffect , useRef, useState } from "react";
import PracticeSettings from "../components/home/PracticeSettings";
import { generateWords } from "../mockData/generateWords";
import { practiceMockData } from "../mockData/practiceMockData";
import type { KeyFeedback } from "../components/home/Keyboard";

// types used by the page, settings, and text generation.
type Difficulty = "easy" | "medium" | "hard";
type Settings = {
  duration: number;
  difficulty: Difficulty;
  numbers: boolean;
  punctuation: boolean;
  custom: string;
};

// Keep one stable function reference while calling the latest version of its logic.
// This lets keyboard listeners see current state without being reattached on every render.
function useLatestCallback<A extends unknown[], R>(callback: (...args: A) => R) {
  const latest = useRef(callback);

  useLayoutEffect(() => {
    latest.current = callback;
  });
  return useCallback((...args: A) => latest.current(...args), []);
}

// Default settings for a new session.
const initial: Settings = {
  duration: 15,
  difficulty: "easy",
  numbers: false,
  punctuation: false,
  custom: "",
};

export default function HomePage() {
  const [settings, setSettings] = useState(initial);
  const [words, setWords] = useState(() => generateWords(initial, practiceMockData));

  // answers contains submitted words; typed contains the current unfinished word.
  const [answers, setAnswers] = useState<string[]>([]);
  const [typed, setTyped] = useState("");
  const [status, setStatus] = useState<"idle" | "running" | "finished">("idle");
  const [elapsed, setElapsed] = useState(0);

  // Only held keys are stored here. Releasing a key removes its color feedback.
  const [pressed, setPressed] = useState<Record<string, KeyFeedback>>({});
  const [customOpen, setCustomOpen] = useState(false);
  const [draft, setDraft] = useState("");
  
  // Refs hold DOM elements and mutable counters without triggering a render.
  const inputRef = useRef<HTMLInputElement>(null);
  const restartRef = useRef<HTMLButtonElement>(null);
  const started = useRef<number | null>(null);
  const attempts = useRef({ correct: 0, total: 0 });

  // Restart with the same words, or regenerate when requested by settings/shortcuts.
  function reset(next = settings, regenerate = false) {
    started.current = null;
    attempts.current = { correct: 0, total: 0 };
    setElapsed(0);
    setAnswers([]);
    setTyped("");
    setStatus("idle");
    setPressed({});
    if (regenerate)
      setWords(generateWords(next, practiceMockData));
    inputRef.current?.focus({ preventScroll: true });
  }

  // Changing a setting starts a fresh session with the updated options.
  function changeSettings(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    reset(next, true);
  }

  // Stable action references allow the memoized settings component to skip renders.
  const updateSettings = useLatestCallback(changeSettings);
  const openCustom = useLatestCallback(() => {
    setDraft(settings.custom);
    setCustomOpen(true);
  });


  const applyCustom = useLatestCallback(() => {
    if (!draft.trim()) return;
    changeSettings({ custom: draft.trim() });
    setCustomOpen(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  });
  const cancelCustom = useLatestCallback(() => {
    setCustomOpen(false);
    inputRef.current?.focus();
  });

  return (
    <main className="box-border mx-auto flex h-full w-full min-h-0 min-w-0 flex-1 flex-col justify-evenly gap-4 overflow-y-auto px-6 py-3 text-[#cad2c5] [font-family:Inter,Arial,sans-serif] [&_*]:box-border [&_button]:cursor-pointer [&_button]:[font:inherit] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-[#cad2c5] [&_button:focus-visible]:outline-offset-4 max-[900px]:px-4 max-[900px]:py-2">
      <header className="shrink-0 text-center">
        <h1 className="m-0 text-[clamp(44px,4.3vw,72px)] font-normal leading-[1.08] tracking-tight">
          <span className="text-[#cad2c5] max-[520px]:block max-[520px]:text-[clamp(42px,10.5vw,54px)]">
            Type Faster.
          </span>{" "}
          <span className="text-[#84a98c] max-[520px]:mt-1 max-[520px]:block max-[520px]:text-[clamp(34px,8.5vw,44px)]">
            Improve daily
          </span>
        </h1>
        <p className="mx-auto mt-2 mb-0 max-w-[900px] text-[clamp(15px,1.3vw,22px)] leading-relaxed text-[#898989] max-[520px]:max-w-[340px]">
          Practice your typing, track your progress, and race players around the world.
        </p>
      </header>
    
      <div className="flex w-full shrink-0 flex-col">
        {/* Options for the next practice session. */}
        <PracticeSettings
          settings={settings}
          changeSettings={updateSettings}
          onCustom={openCustom}
          customOpen={customOpen}
          draft={draft}
          onDraftChange={setDraft}
          onApplyCustom={applyCustom}
          onCancelCustom={cancelCustom}
        />
        
        
      
      
      </div>
    </main>
  );
}
