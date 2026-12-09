import { memo } from "react";
import divider from "../../assets/home/imgLine21.svg";

export type Difficulty = "easy" | "medium" | "hard";
export type Settings = {
  duration: number;
  difficulty: Difficulty;
  numbers: boolean;
  punctuation: boolean;
  custom: string;
};
export function Divider() {
  return (
    <span className="practice-divider mx-[7px] inline-flex h-[26px] w-[26px] items-center justify-center [&_img]:max-w-none [&_img]:rotate-90">
      <img src={divider} alt="" />
    </span>
  );
}

// Settings only need to rerender when their values or action references change.
const PracticeSettings = memo(function PracticeSettings({
  settings,
  changeSettings,
  onCustom,
  customOpen,
  draft,
  onDraftChange,
  onApplyCustom,
  onCancelCustom,
}: {
  settings: Settings;
  changeSettings: (patch: Partial<Settings>) => void;
  onCustom: () => void;
  customOpen: boolean;
  draft: string;
  onDraftChange: (value: string) => void;
  onApplyCustom: () => void;
  onCancelCustom: () => void;
}) {
  return (
    <>
      <div
        className="mx-auto mb-3 flex shrink-0 flex-wrap items-center justify-center gap-[10px] text-sm [&_button]:min-h-[38px] [&_button]:rounded-[13.5px] [&_button]:bg-[#2f3e46] [&_button]:px-5 [&_button]:py-2 [&_button]:text-[#cad2c5] [&_button[aria-pressed=true]]:bg-[#a9c7a6] [&_button[aria-pressed=true]]:text-[#14282c] max-[900px]:[&>.practice-divider]:hidden max-[520px]:gap-2"
        aria-label="Practice settings"
      >
        <button
          className="relative min-w-[98px] [&>img]:absolute [&>img]:top-0 [&>img]:left-0 [&>img]:max-w-none [&>span]:relative"
          aria-pressed={settings.numbers}
          onClick={() =>
            changeSettings({ numbers: !settings.numbers, custom: "" })
          }
        >
          <span>numbers</span>
        </button>
        <button
          aria-pressed={settings.punctuation}
          onClick={() =>
            changeSettings({ punctuation: !settings.punctuation, custom: "" })
          }
        >
          punctuation
        </button>
        <Divider />
        <div className="flex items-center gap-1 rounded-[14px] bg-[#2f3e46] p-1 [&>span]:px-3 [&>button]:min-h-[34px] [&>button]:border [&>button]:border-[#a9c7a6] [&>button]:px-4 [&>button]:py-1 max-[520px]:[&>button]:px-[10px] max-[520px]:[&>span]:px-[6px] bg-[#a9c7a6] text-[#2f3e46] [&>button]:px-3 [&>button[aria-pressed=true]]:border-[#2f3e46]">
          <span>Time</span>
          {[15, 30, 60].map((time) => (
            <button
              key={time}
              aria-pressed={settings.duration === time}
              onClick={() => changeSettings({ duration: time })}
            >
              {time}s
            </button>
          ))}
        </div>
        <Divider />
        <div className="flex items-center gap-1 rounded-[14px] bg-[#2f3e46] p-1 [&>span]:px-3 [&>button]:min-h-[34px] [&>button]:border [&>button]:border-[#a9c7a6] [&>button]:px-4 [&>button]:py-1 max-[520px]:[&>button]:px-[10px] max-[520px]:[&>span]:px-[6px]">
          <span>Difficulty</span>
          {(["easy", "medium", "hard"] as const).map((difficulty) => (
            <button
              key={difficulty}
              aria-pressed={settings.difficulty === difficulty}
              onClick={() => changeSettings({ difficulty, custom: "" })}
            >
              {difficulty}
            </button>
          ))}
        </div>
        <Divider />
        <button aria-pressed={!!settings.custom} onClick={onCustom}>
          custom
        </button>
      </div>
      {/* Show the custom paragraph editor only when requested. */}
      {customOpen && (
        <form
          className="mx-auto mb-[18px] max-w-[900px] rounded-[20px] border border-[#354f52] bg-[#1d3438] p-5 [&_label]:mb-2 [&_label]:block [&_textarea]:min-h-[120px] [&_textarea]:w-full [&_textarea]:resize-y [&_textarea]:rounded-lg [&_textarea]:border [&_textarea]:border-[#84a98c] [&_textarea]:bg-[#14282c] [&_textarea]:p-3 [&_textarea]:text-[#cad2c5] [&_textarea]:[font:inherit] [&_button]:mt-[10px] [&_button]:mr-[10px] [&_button]:rounded-[10px] [&_button]:bg-[#a9c7a6] [&_button]:px-5 [&_button]:py-[10px] [&_button]:text-[#14282c] [&_button:disabled]:cursor-default [&_button:disabled]:opacity-50"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            onApplyCustom();
          }}
        >
          <label htmlFor="practice-custom-text">Your practice text</label>

          <textarea
            id="practice-custom-text"
            autoFocus
            value={draft}
            maxLength={10000}
            onChange={(e) => onDraftChange(e.target.value)}
            placeholder="Paste or write a paragraph…"
            required
          />

          <button type="submit" disabled={!draft.trim()}>
            Use this text
          </button>
          <button type="button" onClick={onCancelCustom}>
            Cancel
          </button>
        </form>
      )}
    </>
  );
});

// Render one word: correct letters are green, mistakes are red, and skipped
// letters are underlined. The active character receives the cursor outline.

export default PracticeSettings;
