import { memo } from "react";
import { FileText } from "lucide-react";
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

const optionClass =
  "min-h-8 rounded-lg px-2 text-nav-foreground transition-colors hover:bg-accent sm:min-h-7 " +
  "aria-pressed:bg-primary aria-pressed:text-primary-foreground";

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
        className="mx-auto mb-2 grid w-full max-w-[780px] grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-end gap-2 rounded-xl border border-border bg-surface p-2 text-xs [zoom:0.9] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto]"
        role="group"
        aria-label="Practice settings"
      >
        <div role="group" aria-label="Time">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-background p-1">
            {[15, 30, 60].map((time) => (
              <button
                key={time}
                type="button"
                className={`${optionClass} max-[420px]:px-0`}
                aria-pressed={settings.duration === time}
                onClick={() => changeSettings({ duration: time })}
              >
                {time}s
              </button>
            ))}
          </div>
        </div>
        <div role="group" aria-label="Difficulty">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-background p-1">
            {(["easy", "medium", "hard"] as const).map((difficulty) => (
              <button
                key={difficulty}
                type="button"
                className={`${optionClass} capitalize max-[420px]:px-0`}
                aria-pressed={settings.difficulty === difficulty}
                onClick={() => changeSettings({ difficulty, custom: "" })}
              >
                {difficulty}
              </button>
            ))}
          </div>
        </div>
        <div className="col-span-2 flex flex-wrap items-end gap-2 lg:col-span-1">
          <div
            className="min-w-max flex-1 lg:flex-none"
            role="group"
            aria-label="Include"
          >
            <div className="flex gap-1 rounded-xl bg-background p-1">
              <button
                type="button"
                className={`${optionClass} flex-1 sm:px-3`}
                aria-pressed={settings.numbers}
                onClick={() => changeSettings({ numbers: !settings.numbers, custom: "" })}
              >
                Numbers
              </button>
              <button
                type="button"
                className={`${optionClass} flex-1 sm:px-3`}
                aria-pressed={settings.punctuation}
                onClick={() => changeSettings({ punctuation: !settings.punctuation, custom: "" })}
              >
                Punctuation
              </button>
            </div>
          </div>
          <button
            type="button"
            className={`flex min-h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-brand/60 px-2.5 transition-colors sm:min-h-9 ${customOpen || settings.custom ? "bg-primary text-primary-foreground" : "bg-primary/10 text-nav-foreground hover:bg-primary/20"}`}
            aria-expanded={customOpen}
            aria-controls={customOpen ? "practice-custom-editor" : undefined}
            onClick={onCustom}
          >
            <FileText size={15} aria-hidden="true" />
            Custom text
          </button>
        </div>
      </div>
      {/* Show the custom paragraph editor only when requested. */}
      {customOpen && (
        <form
          id="practice-custom-editor"
          className="mx-auto mb-2 w-full max-w-[780px] rounded-2xl border border-border bg-surface p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            onApplyCustom();
          }}
        >
          <label className="mb-2 block text-sm font-medium" htmlFor="practice-custom-text">
            Your practice text
          </label>

          <textarea
            id="practice-custom-text"
            className="block min-h-28 w-full resize-y rounded-xl border border-border bg-background p-3 text-base text-foreground placeholder:text-muted-foreground focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/40"
            autoFocus
            value={draft}
            maxLength={10000}
            onChange={(e) => onDraftChange(e.target.value)}
            placeholder="Paste or write a paragraph…"
            required
          />

          <div className="mt-3 flex flex-wrap justify-end gap-2 text-sm">
            <button
              type="button"
              className="min-h-10 rounded-lg px-4 text-foreground hover:bg-accent"
              onClick={onCancelCustom}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-10 rounded-lg bg-primary px-4 text-primary-foreground enabled:hover:bg-primary/85 disabled:opacity-50"
              disabled={!draft.trim()}
            >
              Use this text
            </button>
          </div>
        </form>
      )}
    </>
  );
});

export default PracticeSettings;
