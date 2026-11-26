import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="relative z-10 w-full shrink-0 border-t border-border bg-background">
      <div className="mx-auto flex min-h-[50px] w-full max-w-[1470px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3 text-xs text-muted-foreground md:px-8 sm:py-0">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <p>Type today. A faster tomorrow.</p>

          <p>© 2026 LeetSpeed</p>
        </div>

        <Link
          to="/about"
          className="transition-colors hover:text-primary focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          About
        </Link>
      </div>
    </footer>
  );
}