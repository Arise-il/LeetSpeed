import { useLayoutEffect, useRef } from "react";

// Adapts HomePage's active-word scrolling and per-character feedback.
// A race uses the available flex height rather than the practice area's fixed height.
export default function RaceTextDisplay({
  text,
  typed,
  onChange,
  finished,
}: {
  text: string;
  typed: string;
  onChange: (value: string, deleteWord?: boolean) => void;
  finished: boolean;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const box = viewport.current,
      cursor = active.current;
    if (!box || !cursor) return;
    const top = cursor.offsetTop;
    if (
      top < box.scrollTop ||
      top + cursor.offsetHeight > box.scrollTop + box.clientHeight
    ) {
      box.scrollTop = Math.max(0, top - 20);
    }
  }, [typed]);

  return (
    <section
      className="relative min-h-[145px] flex-1 cursor-text overflow-hidden rounded-[26px] border-[3px] border-[#84a98c] px-[26px] py-[14px] focus-within:border-[#bae4b6] max-[900px]:px-[18px] max-[900px]:py-3 max-[580px]:rounded-[18px] max-[580px]:border-2 max-[580px]:px-3 max-[580px]:py-2"
      onClick={() => input.current?.focus()}
    >
      <div
        className="relative h-full overflow-auto text-[clamp(23px,2.1vw,40px)] leading-[2] font-semibold tracking-[.08em] text-[#898989] [font-family:'Intel_One_Mono',ui-monospace,'Courier_New',monospace] [overflow-wrap:anywhere] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-[580px]:text-[22px] max-[580px]:leading-[1.9] max-[580px]:tracking-[.025em]"
        ref={viewport}
        aria-hidden="true"
      >
        {text.split(/( )/).map((word, wordIndex, parts) => {
          const start = parts.slice(0, wordIndex).join("").length;
          return (
            <span className="whitespace-pre-wrap" key={wordIndex}>
              {[...word].map((char, j) => {
                const index = start + j;
                const isActive = index === typed.length && !finished;
                const isWrong = index < typed.length && typed[index] !== char;
                const highlight = isWrong
                  ? char === " "
                    ? "rounded-sm bg-[#f56f6f]/40"
                    : "text-[#f56f6f]"
                  : index < typed.length
                    ? "text-white"
                    : isActive
                      ? "rounded-[5px] outline-2 outline-[#84a98c]"
                      : "";
                return (
                  <span
                    key={j}
                    ref={isActive ? active : undefined}
                    className={highlight}
                  >
                    {char}
                  </span>
                );
              })}
            </span>
          );
        })}
      </div>
      <textarea
        ref={input}
        className="absolute top-5 left-5 size-px resize-none border-0 p-0 text-base opacity-0"
        aria-label="Type the race text"
        aria-describedby="race-instructions"
        value={typed}
        disabled={finished}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onPaste={(e) => e.preventDefault()}
        onDrop={(e) => e.preventDefault()}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (
            e.key === "Tab" &&
            !e.shiftKey &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey
          ) {
            e.preventDefault();
            return;
          }
          if (
            e.key === "Backspace" &&
            e.ctrlKey &&
            !e.altKey &&
            !e.metaKey &&
            !e.nativeEvent.isComposing
          ) {
            e.preventDefault();
            const wordStart = typed.search(/\S+\s*$/);
            onChange(wordStart < 0 ? "" : typed.slice(0, wordStart), true);
            return;
          }
          if (
            [
              "ArrowLeft",
              "ArrowRight",
              "ArrowUp",
              "ArrowDown",
              "Home",
              "End",
            ].includes(e.key)
          )
            e.preventDefault();
        }}
        onSelect={(e) => {
          const el = e.currentTarget;
          el.setSelectionRange(el.value.length, el.value.length);
        }}
      />
    </section>
  );
}
