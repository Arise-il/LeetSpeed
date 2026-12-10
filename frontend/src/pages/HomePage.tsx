import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import PracticeSettings, { Divider } from "../components/home/PracticeSettings";
import { fetchPracticePassages } from "../services/practiceApi";
import type { PracticePassages } from "../types/practice";
import { generateWords } from "../utils/generateWords";
import TextDisplay from "../components/home/TextDisplay";
import Keyboard from "../components/home/Keyboard";
import type { KeyFeedback } from "../components/home/Keyboard";
import dash from "../assets/home/imgLine23.svg";
import { practiceFallback } from "../assets/home/practiceFallback";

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
function useLatestCallback<A extends unknown[], R>(
  callback: (...args: A) => R,
) {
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
  const [words, setWords] = useState<string[]>([]);
  const [passages, setPassages] = useState<PracticePassages | null>(null);
  const [generation, setGeneration] = useState(0);
  const ready = passages !== null && words.length > 0;

  useEffect(() => {
    const controller = new AbortController();
    fetchPracticePassages(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setPassages(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPassages(practiceFallback);
      });
    return () => controller.abort();
  }, []);

  // Settings can change while fetching; always use the latest selection.
  useEffect(() => {
    if (passages) setWords(generateWords(settings, passages));
  }, [passages, settings, generation]);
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
  const restorePracticeFocus = useRef(false);
  const started = useRef<number | null>(null);
  const attempts = useRef({ correct: 0, total: 0 });
  // The number of submitted words is also the current word index.
  const index = answers.length;

  useLayoutEffect(() => {
    if (customOpen || !ready || !restorePracticeFocus.current) return;
    restorePracticeFocus.current = false;
    inputRef.current?.focus({ preventScroll: true });
  }, [customOpen, ready]);

  // Restart with the same words, or regenerate when requested by settings/shortcuts.
  function reset(regenerate = false) {
    started.current = null;
    attempts.current = { correct: 0, total: 0 };
    setElapsed(0);
    setAnswers([]);
    setTyped("");
    setStatus("idle");
    setPressed({});
    if (regenerate) {
      setWords([]);
      setGeneration((value) => value + 1);
    }
    inputRef.current?.focus({ preventScroll: true });
  }

  // Changing a setting starts a fresh session with the updated options.
  function changeSettings(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    reset(true);
  }

  // Freeze elapsed time and display the results overlay.
  function finish() {
    if (started.current !== null)
      setElapsed(
        Math.min(
          settings.duration,
          (performance.now() - started.current) / 1000,
        ),
      );
    setStatus("finished");
  }

  // Process one printable character immediately; input is never debounced.
  function accept(character: string) {
    if (customOpen || !ready || status === "finished") return;
    const now = performance.now();
    if (
      started.current !== null &&
      now - started.current >= settings.duration * 1000
    ) {
      finish();
      return;
    }
    if (started.current === null) {
      started.current = now;
      setStatus("running");
    }
    // Space submits the word. Any missing letters also count as accuracy errors.
    if (character === " ") {
      attempts.current.total +=
        1 + Math.max(0, words[index].length - typed.length);
      if (typed === words[index]) attempts.current.correct++;
      setAnswers([...answers, typed]);
      setTyped("");
      if (index === words.length - 1) finish();
    } else {
      // Allow some extra characters while preventing an unlimited incorrect word.
      if (typed.length >= words[index].length + 20) return;
      attempts.current.total++;
      if (character === words[index][typed.length]) attempts.current.correct++;
      const next = typed + character;
      setTyped(next);
      if (index === words.length - 1 && next.length === words[index].length)
        finish();
    }
  }

  // Delete from the current word, or go back to the previous word when this one is empty.
  // Accuracy keeps earlier attempts, so correcting a mistake does not erase its history.
  function backspace(wholeWord: boolean) {
    if (!ready || status === "finished") return;
    if (typed) setTyped(wholeWord ? "" : typed.slice(0, -1));
    else if (answers.length) {
      setTyped(wholeWord ? "" : answers[answers.length - 1]);
      setAnswers(answers.slice(0, -1));
    }
  }

  // Refresh the display four times per second. Measure real elapsed time rather
  // than subtracting a fixed amount, since timer callbacks can run late.
  useEffect(() => {
    if (status !== "running") return;
    const timer = window.setInterval(() => {
      const seconds = (performance.now() - started.current!) / 1000;
      setElapsed(Math.min(seconds, settings.duration));
      if (seconds >= settings.duration) setStatus("finished");
    }, 250);
    return () => clearInterval(timer);
  }, [status, settings.duration]);

  // This stable handler reads the newest state through useLatestCallback.
  const onKey = useLatestCallback((event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (customOpen || event.isComposing || !ready) return;
    // Leave other text fields and the custom-text form free to handle their own input.
    const otherInput =
      target !== inputRef.current &&
      (target.matches("input,textarea,select") || target.isContentEditable);
    if (otherInput) return;
    if (
      target === inputRef.current &&
      event.key === "Tab" &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      return;
    }
    const expired =
      started.current !== null &&
      performance.now() - started.current >= settings.duration * 1000;
    const printable =
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey;
    const typingTarget = !target.closest("button,a,select");
    // Decide the keycap color BEFORE accepting the character and advancing the cursor.
    if (event.code && typingTarget) {
      const correct =
        event.key === " "
          ? typed === words[index]
          : event.key === words[index]?.[typed.length];
      const feedback: KeyFeedback =
        printable && status !== "finished" && !expired
          ? correct
            ? "correct"
            : "incorrect"
          : "neutral";
      setPressed((previous) =>
        previous[event.code] === feedback
          ? previous
          : { ...previous, [event.code]: feedback },
      );
    }
    if (
      event.key === "Enter" &&
      event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      if (!event.repeat) reset();
      return;
    }
    // Generate new text with Escape or Ctrl+Shift+C.
    if (
      event.key === "Escape" ||
      (event.ctrlKey && event.shiftKey && event.code === "KeyC")
    ) {
      event.preventDefault();
      reset(true);
      setPressed({ [event.code]: "neutral" });
      return;
    }
    if (
      event.key === "Backspace" &&
      typingTarget &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      backspace(event.ctrlKey);
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (target.closest("button,a,select")) return;
    if (event.key.length === 1) {
      event.preventDefault();
      inputRef.current?.focus({ preventScroll: true });
      accept(event.key);
    }
  });

  // Subscribe once per mount. Clean up listeners on unmount and clear held keys
  // when the window loses focus, so a missed keyup cannot leave a key highlighted.
  useEffect(() => {
    function release(event: KeyboardEvent) {
      setPressed((previous) => {
        if (!(event.code in previous)) return previous;
        const next = { ...previous };
        delete next[event.code];
        return next;
      });
    }
    function clearKeys() {
      setPressed({});
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", clearKeys);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", clearKeys);
    };
  }, [onKey]);

  // Cache the score for submitted words; only recalculate it when answers change.
  const completedCorrect = useMemo(
    () =>
      answers.reduce((total, answer, i) => {
        for (let j = 0; j < answer.length; j++)
          if (answer[j] === words[i]?.[j]) total++;
        return total + (answer === words[i] ? 1 : 0);
      }, 0),
    [answers, words],
  );
  // Add the current word separately because it changes on each keystroke.
  let correctCharacters = completedCorrect;
  for (let j = 0; j < typed.length; j++)
    if (typed[j] === words[index]?.[j]) correctCharacters++;
  // Store the newest counters for the slower statistics display updates.
  const score = useRef({ correctCharacters: 0, correct: 0, total: 0 });
  useLayoutEffect(() => {
    score.current = { correctCharacters, ...attempts.current };
  });
  const [statistics, setStatistics] = useState({ wpm: 0, accuracy: 100 });
  // Refresh numbers on timer ticks; never delay input or key feedback.
  useEffect(() => {
    const current = score.current;
    setStatistics({
      // Standard WPM uses five characters per word: characters / 5 * 60 / seconds.
      wpm:
        elapsed > 0
          ? Math.round((current.correctCharacters * 12) / elapsed)
          : 0,
      accuracy: current.total
        ? Math.round((current.correct / current.total) * 100)
        : 100,
    });
  }, [elapsed, status, words]);
  const { wpm, accuracy } = statistics;
  // Stable action references allow the memoized settings component to skip renders.
  const updateSettings = useLatestCallback(changeSettings);
  const openCustom = useLatestCallback(() => {
    setDraft(settings.custom);
    setCustomOpen(true);
  });

  // Stable props keep the memoized display and settings from rerendering unnecessarily.
  const handleCharacter = useLatestCallback(accept);
  const restartPractice = useLatestCallback(() => reset());
  const applyCustom = useLatestCallback(() => {
    if (!draft.trim()) return;
    changeSettings({ custom: draft.trim() });
    restorePracticeFocus.current = true;
    setCustomOpen(false);
  });
  const cancelCustom = useLatestCallback(() => {
    restorePracticeFocus.current = true;
    setCustomOpen(false);
  });

  return (
    <main className="box-border mx-auto flex h-full w-full min-h-0 min-w-0 flex-1 flex-col justify-evenly gap-4 overflow-y-auto px-6 py-3 text-[#cad2c5] [font-family:Inter,Arial,sans-serif] [&_*]:box-border [&_button]:cursor-pointer [&_button]:[font:inherit] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-[#cad2c5] [&_button:focus-visible]:outline-offset-4 max-[900px]:px-4 [@media(max-height:820px)]:gap-2 [@media(max-height:820px)]:py-2">
      {/* The layout supplies the available height; avoid h-screen here because
          the shared header and footer also need space in the viewport. */}
      <header className="shrink-0 text-center">
        <h1 className="m-0 text-[clamp(44px,4.3vw,72px)] font-normal leading-[1.08] tracking-tight [@media(max-height:820px)]:text-[clamp(30px,3.8vw,50px)]">
          <span className="text-[#cad2c5] max-[520px]:block max-[520px]:text-[clamp(32px,9vw,44px)]">
            Type Faster.
          </span>{" "}
          <span className="text-[#84a98c] max-[520px]:mt-1 max-[520px]:block max-[520px]:text-[clamp(34px,8.5vw,44px)]">
            Improve daily
          </span>
        </h1>
        <p className="mx-auto mt-2 mb-0 max-w-[900px] text-[clamp(15px,1.3vw,22px)] leading-relaxed text-[#898989] max-[520px]:max-w-[340px] [@media(max-height:820px)]:mt-1 [@media(max-height:820px)]:text-sm">
          Practice your typing, track your progress, and race players around the
          world.
        </p>
      </header>

      {/* Keep the settings, paragraph, and instructions together while the outer
          justify-evenly gives each main section equal surrounding vertical space. */}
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

        {/* Timer, statistics, typing input, and visible words. */}
        {!ready ? (
          <div
            className="mx-auto flex min-h-[200px] w-full max-w-[1366px] [@media(max-height:820px)]:min-h-[150px] flex-col items-center justify-center gap-4 rounded-[35px] border border-[#354f52] bg-[#1d3438] p-6"
            aria-busy="true"
          >
            <p role="status">Loading practice text…</p>
          </div>
        ) : (
          <TextDisplay
            words={words}
            answers={answers}
            typed={typed}
            status={status}
            duration={settings.duration}
            elapsed={elapsed}
            wpm={wpm}
            accuracy={accuracy}
            inputLocked={customOpen}
            inputRef={inputRef}
            onCharacter={handleCharacter}
            onRestart={restartPractice}
          />
        )}

        <div
          className="mt-2 hidden shrink-0 flex-wrap items-center justify-center gap-4 text-[13px] md:flex text-[#898989] [&_button]:flex [&_button]:items-center [&_button]:gap-3 [&_button]:bg-transparent [&_button]:p-0 [&_button]:text-inherit [&_kbd]:rounded [&_kbd]:bg-[#a9c7a6] [&_kbd]:px-[7px] [&_kbd]:py-[3px] [&_kbd]:text-[#2f3e46] [&_kbd]:[font:inherit] [&_img]:max-w-none max-[520px]:gap-[14px] max-[520px]:text-[11px] max-[520px]:[&_button]:gap-[6px] max-[520px]:[&>.practice-divider]:hidden"
          id="practice-help"
        >
          <button aria-keyshortcuts="Control+Enter" onClick={() => reset()}>
            <kbd>ctrl + enter</kbd>
            <img src={dash} alt="" />
            Restart
          </button>
          <Divider />
          <button onClick={() => reset(true)}>
            <kbd>Escape</kbd>
            <span>or</span>
            <kbd>ctrl + shift + c</kbd>
            <img src={dash} alt="" />
            Generate another text
          </button>
          <Divider />
          <span className="flex items-center gap-3">
            <kbd>ctrl + backspace</kbd>
            <img src={dash} alt="" />
            Delete a word
          </span>
        </div>

        {/* switche between desktop instructions and the mobile tap hint. */}
        <p
          id="practice-instructions"
          className="mt-1 mb-0 min-h-[15px] shrink-0 text-center text-xs text-[#898989]"
        >
          <span className="hidden md:inline">
            {!ready
              ? ""
              : status === "idle"
                ? "Press a character key to start"
                : status === "running"
                  ? "Space: next word · Backspace: correct"
                  : "Restart to practice again"}
          </span>
          <span className="md:hidden">
            {!ready
              ? ""
              : status === "finished"
                ? "Tap Try again to restart"
                : "Tap the paragraph to open your keyboard"}
          </span>
        </p>
      </div>

      {/* Display-only keyboard: physical key events control its feedback colors. */}
      <Keyboard pressed={pressed} />
    </main>
  );
}
