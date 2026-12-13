
import { useState, type SubmitEventHandler } from "react";
import { ArrowRight, FileText, Info, Shuffle } from "lucide-react";
import type { RoomConfig } from "../../types/room";

type ParagraphMode = "random" | "custom";
type Difficulty = "easy" | "medium" | "hard";
type TimeOption = 30 | 60 | 120 | "custom";
type PlayerCount = 2 | 3 | 4;

type RoomConfigFormProps = {
  mode?: "create" | "edit" | "view";
  initialConfig?: RoomConfig;
  currentPlayers?: number;
  saving?: boolean;
  onSave?: (config: RoomConfig) => void | Promise<void>;
};

export default function RoomConfigForm({
  mode = "create",
  initialConfig,
  currentPlayers = 1,
  saving = false,
  onSave,
}: RoomConfigFormProps) {
  // Room snapshots may contain uppercase enums and a generated random paragraph.
  const initialMode: ParagraphMode =
    initialConfig?.paragraphMode.toLowerCase() === "custom" ? "custom" : "random";
  const initialDifficulty = initialConfig?.difficulty?.toLowerCase();

  const [paragraphMode, setParagraphMode] = useState<ParagraphMode>(initialMode);

  const [difficulty, setDifficulty] = useState<Difficulty>(
    initialMode === "random" &&
      (initialDifficulty === "easy" || initialDifficulty === "medium" || initialDifficulty === "hard")
      ? initialDifficulty
      : "medium",
  );

  // Only saved custom text belongs in the custom textarea.
  // Keep the user's own draft when switching modes within this open form.
  const [paragraph, setParagraph] = useState(
    initialMode === "custom" ? initialConfig?.paragraph ?? "" : "",
  );

  const isPresetTime =
    initialConfig?.maxTime === 30 ||
    initialConfig?.maxTime === 60 ||
    initialConfig?.maxTime === 120;

  const [maxTime, setMaxTime] = useState<TimeOption>(
    initialConfig
      ? isPresetTime
        ? (initialConfig.maxTime as 30 | 60 | 120)
        : "custom"
      : 60,
  );

  const [customTime, setCustomTime] = useState(
    initialConfig && !isPresetTime
      ? String(initialConfig.maxTime)
      : "",
  );

  const [maxPlayers, setMaxPlayers] = useState<PlayerCount>(
    initialConfig?.maxPlayers ?? 4,
  );

  const [error, setError] = useState<string | null>(null);

  const isViewMode = mode === "view";

  const selectedStyle =
    "border-brand bg-brand text-primary-foreground";

  const defaultStyle =
    "border-foreground/30 bg-transparent text-foreground hover:border-brand";

  const optionStyle = (selected: boolean) =>
    `flex min-w-0 items-center justify-center rounded-lg border text-sm font-medium transition-colors ${
      selected ? selectedStyle : defaultStyle
    }`;

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();

    if (isViewMode || saving) return;

    setError(null);

    const duration =
      maxTime === "custom" ? Number(customTime) : maxTime;

    if (
      (maxTime === "custom" && customTime.trim() === "") ||
      !Number.isSafeInteger(duration) ||
      duration <= 0
    ) {
      setError("Please enter a valid time in seconds.");
      return;
    }

    if (paragraphMode === "custom" && !paragraph.trim()) {
      setError("Please enter a paragraph.");
      return;
    }

    if (maxPlayers < currentPlayers) {
      setError(
        "Maximum players cannot be below the current player count.",
      );
      return;
    }

    const roomConfig: RoomConfig = {
      paragraphMode,
      difficulty:
        paragraphMode === "custom" ? null : difficulty,
      paragraph:
        paragraphMode === "custom" ? paragraph.trim() : "",
      maxTime: duration,
      maxPlayers,
    };

    onSave?.(roomConfig);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <fieldset
        disabled={isViewMode || saving}
        className="min-w-0 space-y-5 disabled:opacity-80"
      >
        {/* Paragraph Mode */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            aria-pressed={paragraphMode === "random"}
            onClick={() => setParagraphMode("random")}
            className={`flex min-h-[88px] items-center gap-3 rounded-xl border p-3 text-left ${
              paragraphMode === "random"
                ? "border-brand bg-background/30"
                : "border-foreground/20"
            }`}
          >
            <Shuffle size={22} className="shrink-0 text-brand" />

            <span>
              <span className="block text-sm font-medium text-foreground">
                Random paragraph
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                We'll choose a paragraph based on your settings.
              </span>
            </span>
          </button>

          <button
            type="button"
            aria-pressed={paragraphMode === "custom"}
            onClick={() => setParagraphMode("custom")}
            className={`flex min-h-[88px] items-center gap-3 rounded-xl border p-3 text-left ${
              paragraphMode === "custom"
                ? "border-brand bg-background/30"
                : "border-foreground/20"
            }`}
          >
            <FileText size={22} className="shrink-0 text-brand" />

            <span>
              <span className="block text-sm font-medium text-foreground">
                Choose paragraph
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Write your own paragraph.
              </span>
            </span>
          </button>
        </div>

        <div className="h-px bg-foreground/30" />

        {/* Paragraph-specific settings */}
        {paragraphMode === "random" ? (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-medium text-foreground">
              Difficulty
              <Info size={14} className="text-brand" />
            </p>

            <div className="grid grid-cols-3 gap-3">
              {(["easy", "medium", "hard"] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={difficulty === level}
                  onClick={() => setDifficulty(level)}
                  className={`${optionStyle(
                    difficulty === level,
                  )} h-[50px] capitalize`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <label
              htmlFor="room-paragraph"
              className="block text-sm font-medium text-foreground"
            >
              Your Paragraph
            </label>

            <textarea
              id="room-paragraph"
              value={paragraph}
              onChange={(event) => setParagraph(event.target.value)}
              placeholder="Write or paste your paragraph here..."
              required
              className="block h-[86px] w-full resize-none rounded-lg border border-foreground/30 bg-transparent p-3 text-sm text-foreground outline-none placeholder:text-foreground/50 focus:border-brand"
            />
          </div>
        )}

        {/* Max Time */}
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
            Max Time
            <Info size={14} className="text-brand" />
          </p>

          <div className="grid grid-cols-4 gap-2">
            {([30, 60, 120] as const).map((time) => (
              <button
                key={time}
                type="button"
                aria-pressed={maxTime === time}
                onClick={() => setMaxTime(time)}
                className={`${optionStyle(maxTime === time)} h-[50px]`}
              >
                {time}
              </button>
            ))}

            {maxTime === "custom" ? (
              <input
                id="custom-time"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={customTime}
                onChange={(event) => {
                  const value = event.target.value;

                  if (/^\d*$/.test(value)) {
                    setCustomTime(value);
                  }
                }}
                placeholder="Sec"
                aria-label="Custom time in seconds"
                autoFocus={!isViewMode}
                className="h-[50px] w-full min-w-0 rounded-lg border border-brand bg-background/30 px-1 text-center text-sm text-foreground outline-none focus:ring-2 focus:ring-brand/30"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCustomTime("");
                  setMaxTime("custom");
                }}
                className={`${optionStyle(false)} h-[50px]`}
              >
                Custom
              </button>
            )}
          </div>
        </div>

        {/* Max Players */}
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
            Max Players
            <Info size={14} className="text-brand" />
          </p>

          <div className="grid grid-cols-3 gap-3">
            {([2, 3, 4] as const).map((count) => (
              <button
                key={count}
                type="button"
                disabled={count < currentPlayers}
                aria-pressed={maxPlayers === count}
                onClick={() => setMaxPlayers(count)}
                className={`${optionStyle(
                  maxPlayers === count,
                )} h-[50px] disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {count}
              </button>
            ))}
          </div>
        </div>
      </fieldset>

      {/* Client-side validation error */}
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}

      {/* Create / Save button */}
      {!isViewMode && (
        <button
          type="submit"
          disabled={saving}
          className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[10px] bg-brand text-base font-semibold text-primary-foreground hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving
            ? mode === "edit"
              ? "Saving..."
              : "Creating..."
            : mode === "edit"
              ? "Save Changes"
              : "Create Room"}

          {!saving && <ArrowRight size={18} />}
        </button>
      )}

      {/* Create mode footer */}
      {mode === "create" && (
        <p className="text-center text-xs text-muted-foreground">
          You can invite your friends after creating the room.
        </p>
      )}
    </form>
  );
}
