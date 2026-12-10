import { memo } from "react";

const rows = [
  [
    "ESC",
    "1|!",
    "2|@",
    "3|#",
    "4|$",
    "5|%",
    "6|^",
    "7|&",
    "8|*",
    "9|(",
    "0|)",
    "-|_",
    "=|+",
    "BACKSPACE",
  ],
  [
    "TAB",
    "Q",
    "W",
    "E",
    "R",
    "T",
    "Y",
    "U",
    "I",
    "O",
    "P",
    "[|{",
    "]|}",
    "\\||",
  ],
  ["CAPS", "A", "S", "D", "F", "G", "H", "J", "K", "L", ";|:", "'|\"", "ENTER"],
  ["SHIFT", "Z", "X", "C", "V", "B", "N", "M", ",|<", ".|>", "/|?", "SHIFT"],
  ["CTRL", "WIN", "ALT", "SPACE", "ALT", "FN", "MENU", "CTRL"],
];
export type KeyFeedback = "correct" | "incorrect" | "neutral";
// Physical KeyboardEvent.code values match the positions in rows above.
// Using code keeps uppercase letters and shifted symbols on the correct keycap.
const keyCodes = [
  [
    "Escape",
    "Digit1",
    "Digit2",
    "Digit3",
    "Digit4",
    "Digit5",
    "Digit6",
    "Digit7",
    "Digit8",
    "Digit9",
    "Digit0",
    "Minus",
    "Equal",
    "Backspace",
  ],
  [
    "Tab",
    "KeyQ",
    "KeyW",
    "KeyE",
    "KeyR",
    "KeyT",
    "KeyY",
    "KeyU",
    "KeyI",
    "KeyO",
    "KeyP",
    "BracketLeft",
    "BracketRight",
    "Backslash",
  ],
  [
    "CapsLock",
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyF",
    "KeyG",
    "KeyH",
    "KeyJ",
    "KeyK",
    "KeyL",
    "Semicolon",
    "Quote",
    "Enter",
  ],
  [
    "ShiftLeft",
    "KeyZ",
    "KeyX",
    "KeyC",
    "KeyV",
    "KeyB",
    "KeyN",
    "KeyM",
    "Comma",
    "Period",
    "Slash",
    "ShiftRight",
  ],
  [
    "ControlLeft",
    "MetaLeft",
    "AltLeft",
    "Space",
    "AltRight",
    "Fn",
    "ContextMenu",
    "ControlRight",
  ],
];

// Memoization lets unchanged keys skip rendering when another key is pressed.
const Keycap = memo(function Keycap({
  entry,
  r,
  code,
  feedback,
}: {
  entry: string;
  r: number;
  code: string;
  feedback?: KeyFeedback;
}) {
  const [label, ...symbols] = entry.split("|");
  const shifted = symbols.join("|");
  const special = label.length > 1 && label !== "SPACE";

  const active = feedback !== undefined;
  // Larger flex values give wide keys such as Space and Shift more room.
  const weight =
    label === "SPACE"
      ? 6.5
      : label === "BACKSPACE"
        ? 2
        : label === "SHIFT"
          ? 2.5
          : ["TAB", "CAPS", "ENTER"].includes(label)
            ? 1.7
            : special && r === 4
              ? 1.25
              : 1;
  return (
    <div
      data-key-code={code}
      data-feedback={feedback ?? "idle"}
      className={`transition-colors duration-75 motion-reduce:transition-none flex h-[clamp(27px,4.2dvh,43px)] min-w-0 items-start justify-between rounded-[7px] p-[clamp(3px,.7dvh,7px)] shadow-[0_2px_2px_#0004] text-[13px] leading-none font-semibold [font-family:Arial,sans-serif] [&_small]:text-[11px] [&_small]:opacity-60 max-[900px]:text-[9px] max-[900px]:[&_small]:text-[8px] ${active ? (feedback === "incorrect" ? "translate-y-[2px] border-b-[3px] border-[#a72e2e] bg-[#dc5454] text-white" : feedback === "correct" ? "translate-y-[2px] border-b-[3px] border-[#287545] bg-[#4da66c] text-white" : "translate-y-[2px] border-b-[3px] border-[#64748b] bg-[#94a3b8] text-[#14282c]") : label === "ESC" ? "border-b-[6px] border-[#b22204] bg-[#ff5335] text-[#e5eee1]" : special ? "border-b-[6px] border-[#a4a5ae] bg-[#d5d6dc] text-[#464a53]" : "border-b-[6px] border-[#91ae90] bg-[#a9c7a6] text-[#2c2f3a]"}`}
      style={{ flex: weight }}
    >
      <span>{label === "SPACE" ? "" : label}</span>
      <small>{shifted}</small>
    </div>
  );
});

// Build the visual keyboard from the labels, physical codes, and held-key feedback.
const Keyboard = memo(function Keyboard({
  pressed,
}: {
  pressed: Record<string, KeyFeedback>;
}) {
  return (
    <div
      className="mx-auto mt-0 flex w-full max-w-[900px] shrink-0 flex-col gap-[5px] rounded-[15px] border-[3px] border-[#3a4f38] bg-[#1d3438] p-3 max-[900px]:p-2 max-[520px]:hidden [@media(max-height:820px)]:gap-1 [@media(max-height:820px)]:p-2"
      aria-hidden="true"
    >
      {rows.map((row, r) => (
        <div className="flex gap-[5px] max-[900px]:gap-[3px]" key={r}>
          {row.map((entry, i) => {
            return (
              <Keycap
                key={i}
                entry={entry}
                r={r}
                code={keyCodes[r][i]}
                feedback={pressed[keyCodes[r][i]]}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
});

// Small decorative separator reused in settings and statistics.

export default Keyboard;
