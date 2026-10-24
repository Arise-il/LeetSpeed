import type { ReactNode } from "react";

type AuthLayoutProps = {
  title: ReactNode;
  subtitle: string;
  children: ReactNode;
};

function KeyboardKey({
  letter,
  rotation = "",
}: {
  letter: string;
  rotation?: string;
}) {
  return (
    <div
      className={`
        flex size-14 items-center justify-center
        rounded-xl border border-border
        bg-accent/80
        text-xl font-semibold text-foreground
        shadow-lg
        ${rotation}
      `}
    >
      {letter}
    </div>
  );
}

export default function AuthLayout({
  title,
  subtitle,
  children,
}: AuthLayoutProps) {
  return (
    <section className="h-full w-full overflow-x-hidden overflow-y-auto">
      <div
        className="
          mx-auto grid min-h-full w-full max-w-[1470px]
          grid-cols-1 items-center gap-8
          px-4 py-6 sm:px-8
          xl:grid-cols-[1fr_minmax(0,600px)_1fr]
        "
      >
        {/* Left: Tagline */}
        <div
          aria-hidden="true"
          className="pointer-events-none hidden justify-self-start xl:block"
        >
          <div className="text-[32px] leading-[1.3] font-light">
            <p className="text-foreground">Type</p>
            <p className="text-brand">today.</p>
            <p className="text-foreground">A faster</p>
            <p className="text-brand">tomorrow.</p>
          </div>

          <div className="mt-5 h-0.5 w-12 bg-primary" />
        </div>

        {/* Center: Authentication */}
        <div className="w-full max-w-[600px] justify-self-center">
          <div className="mb-4 text-center">
            <h1 className="text-3xl font-normal text-foreground sm:text-4xl">
              {title}
            </h1>

            <p className="mt-2 text-sm text-muted-foreground">
              {subtitle}
            </p>
          </div>

          {children}
        </div>

        {/* Right: Decorative WASD keys */}
        <div
          aria-hidden="true"
          className="
            pointer-events-none hidden
            justify-self-end opacity-70 xl:block
          "
        >
          <div className="flex flex-col items-center gap-2">
            <KeyboardKey letter="W" rotation="-rotate-6" />

            <div className="flex gap-2">
              <KeyboardKey letter="A" rotation="-rotate-3" />
              <KeyboardKey letter="S" rotation="rotate-3" />
              <KeyboardKey letter="D" rotation="-rotate-6" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}