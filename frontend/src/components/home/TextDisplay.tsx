import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import cursorLine from "../../assets/home/imgLine22.svg";
import { Divider } from "./PracticeSettings";

const Word = memo(function Word({
  word,
  answer,
  i,
  stage,
  finished,
  activeRef,
}: {
  word: string;
  answer: string;
  i: number;
  stage: "past" | "active" | "future";
  finished: boolean;
  activeRef: React.RefObject<HTMLSpanElement | null>;
}) {
  const reached = stage !== "future";
  const isActive = stage === "active";
  const wrong =
    stage === "past"
      ? answer !== word
      : [...answer].some((char, j) => char !== word[j]);
  return (
    <span
      ref={isActive ? activeRef : undefined}
      data-word-index={i}
      className={`my-[9px] mr-[.55em] inline-block max-w-full rounded-[10px] px-[3px] align-top leading-[1.55] whitespace-pre-wrap min-[521px]:max-[900px]:my-[10px] ${reached ? (wrong ? "bg-[#84656580]" : "bg-[#84a98c38]") : ""}`}
    >
      {[...word].map((char, j) => (
        <span
          key={j}
          className={`${j < answer.length ? (answer[j] === char ? "text-[#b9e5bc]" : "text-[#f56f6f]") : stage === "past" ? "text-[#f56f6f] underline decoration-dotted" : ""} ${stage === "active" && j === answer.length && !finished ? "relative rounded-[5px] outline-2 outline-[#84a98c]" : ""}`}
        >
          {char}
          {stage === "active" && j === answer.length && !finished && (
            <img
              className="pointer-events-none absolute top-1/2 left-[-23px] max-w-none rotate-90 max-[900px]:hidden"
              src={cursorLine}
              alt=""
            />
          )}
        </span>
      ))}
      {[...answer.slice(word.length)].map((char, j) => (
        <span key={`extra-${j}`} className="text-[#f56f6f]">
          {char}
        </span>
      ))}
      {stage === "active" && answer.length >= word.length && !finished && (
        <span className="inline-block h-[1em] border-l-2 border-[#84a98c] align-middle" />
      )}
    </span>
  );
});

// Render a limited window of words instead of mounting the entire exercise.
const TypingArea = memo(function TypingArea({
  words,
  answers,
  typed,
  finished,
}: {
  words: string[];
  answers: string[];
  typed: string;
  finished: boolean;
}) {
  const index = answers.length;
  const activeRef = useRef<HTMLSpanElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  // Move the window every 40 words, retaining up to 10 earlier words for context.
  const start = Math.max(0, Math.floor(index / 40) * 40 - 10);
  // Keep context around the current word without mounting the full exercise.
  const visible = useMemo(() => words.slice(start, start + 70), [words, start]);

  // Keep the active word visible before the browser paints the updated frame.
  useLayoutEffect(() => {
    const active = activeRef.current,
      viewport = viewportRef.current;
    if (!active || !viewport) return;
    const top = active.offsetTop;
    if (
      top < viewport.scrollTop ||
      top + active.offsetHeight > viewport.scrollTop + viewport.clientHeight
    ) {
      viewport.scrollTop = Math.max(0, top - 50);
    }
  }, [index, typed, start, words]);
  return (
    <div
      className="relative h-[clamp(112px,22dvh,192px)] overflow-auto text-[clamp(24px,2.1vw,36px)] leading-[1.8] text-[#898989] [overflow-wrap:anywhere] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [font-family:'Intel_One_Mono',ui-monospace,'Courier_New',monospace] max-[900px]:h-[clamp(112px,22dvh,180px)] max-[900px]:text-[28px] max-[900px]:leading-[70px] max-[520px]:h-[180px] max-[520px]:text-2xl max-[520px]:leading-[58px]"
      ref={viewportRef}
    >
      {visible.map((word, offset) => {
        const i = start + offset;
        return (
          <Word
            key={i}
            word={word}
            i={i}
            stage={i < index ? "past" : i === index ? "active" : "future"}
            answer={i < index ? answers[i] : i === index ? typed : ""}
            finished={i === index && finished}
            activeRef={activeRef}
          />
        );
      })}
    </div>
  );
});

// Main controller: settings, typing progress, timer, shortcuts, and results.

type TextDisplayProps = {
  words: string[];
  answers: string[];
  typed: string;
  status: "idle" | "running" | "finished";
  duration: number;
  elapsed: number;
  wpm: number;
  accuracy: number;
  inputLocked: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  onCharacter: (character: string) => void;
  onRestart: () => void;
};

// Display receives game data and sends input/restart actions back to HomePage.
const TextDisplay = memo(function TextDisplay({
  words,
  answers,
  typed,
  status,
  duration,
  elapsed,
  wpm,
  accuracy,
  inputLocked,
  inputRef,
  onCharacter,
  onRestart,
}: TextDisplayProps) {
  const [focused, setFocused] = useState(false);
  return (
    <section
      className={`relative mx-auto w-full max-w-[1366px] shrink-0 cursor-text rounded-[35px] border border-[#354f52] bg-[#1d3438] px-6 pt-3 pb-3 max-[900px]:rounded-3xl max-[900px]:px-5 max-[900px]:py-3 max-[520px]:px-3 max-[520px]:py-3 ${focused ? "focused" : ""}`}
      aria-label="Typing practice"
      inert={inputLocked}
      onClick={() => inputRef.current?.focus()}
    >
      <div className="flex items-center justify-between px-[10px] text-xl [&>div]:flex [&>div]:items-center [&>div]:gap-[18px] max-[900px]:text-base max-[900px]:[&>div]:gap-[5px] max-[520px]:px-0 max-[520px]:text-sm max-[520px]:[&_.practice-divider]:mx-0 max-[520px]:[&_.practice-divider]:w-[10px]">
        <span>{Math.ceil(duration - elapsed)}s</span>
        <div>
          <span>WPM {wpm}</span>
          <Divider />
          <span>ACC {accuracy}%</span>
        </div>
      </div>
      {/* Invisible real input lets tapping the paragraph open a mobile keyboard. */}
      <input
        ref={inputRef}
        className="absolute top-[55px] left-6 h-px w-px border-0 p-0 text-base opacity-0"
        aria-label="Type the displayed words"
        aria-describedby="practice-instructions"
        value=""
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPaste={(e) => e.preventDefault()}
        onChange={(e) => {
          const value = e.target.value;
          if (value.length === 1) onCharacter(value);
        }}
      />
      <TypingArea
        words={words}
        answers={answers}
        typed={typed}
        finished={status === "finished"}
      />
      {/* Cover the typing area with results after completion or timeout. */}
      {status === "finished" && (
        <div
          className="absolute inset-x-3 top-[55px] bottom-3 flex cursor-default flex-col items-center justify-center gap-4 rounded-3xl bg-[#14282cf5] text-[22px] [&_button]:rounded-[10px] [&_button]:bg-[#a9c7a6] [&_button]:px-5 [&_button]:py-[10px] [&_button]:text-[#14282c]"
          role="status"
        >
          <strong>Practice complete</strong>
          <span>
            {wpm} WPM · {accuracy}% accuracy
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRestart();
            }}
          >
            Try again
          </button>
        </div>
      )}
    </section>
  );
});

export default TextDisplay;
