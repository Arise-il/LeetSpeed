import { ArrowRight, Users, Zap } from "lucide-react";

type RaceDropdownProps = {
  open: boolean;
  onToggle: () => void;
  onQuickRace: () => void;
  onPrivateRace: () => void;
};

export default function RaceDropdown({
  open,
  onToggle,
  onQuickRace,
  onPrivateRace,
}: RaceDropdownProps) {
  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="race-dropdown"
        onClick={onToggle}
        className={`flex cursor-pointer items-center gap-2 text-lg transition-colors hover:text-primary ${
          open ? "text-primary" : "text-nav-foreground"
        }`}
      >
        Race
        <span
          aria-hidden="true"
          className={`transition-transform ${open ? "rotate-180" : ""}`}
        >
          ⌄
        </span>
      </button>

      {open && (
        <div
          id="race-dropdown"
          className="absolute top-full left-1/2 z-50 mt-5 w-[290px] -translate-x-1/2 rounded-2xl border border-border bg-background p-2 shadow-2xl"
        >
          <button
            type="button"
            onClick={onQuickRace}
            className="group flex w-full cursor-pointer items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
              <Zap size={23} />
            </span>

            <span className="min-w-0 flex-1">
              <span className="block font-medium text-foreground">
                Quick Race
              </span>
              <span className="block text-xs leading-relaxed text-muted-foreground">
                Find a random opponent and start typing
              </span>
            </span>

            <ArrowRight
              size={17}
              className="shrink-0 text-foreground transition-transform group-hover:translate-x-1"
            />
          </button>

          <button
            type="button"
            onClick={onPrivateRace}
            className="group flex w-full cursor-pointer items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
              <Users size={23} />
            </span>

            <span className="min-w-0 flex-1">
              <span className="block font-medium text-foreground">
                Private Race
              </span>
              <span className="block text-xs leading-relaxed text-muted-foreground">
                Play with friends using a room code
              </span>
            </span>

            <ArrowRight
              size={17}
              className="shrink-0 text-foreground transition-transform group-hover:translate-x-1"
            />
          </button>
        </div>
      )}
    </div>
  );
}
