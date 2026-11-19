
import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="flex h-full w-full min-h-0 items-center justify-center overflow-hidden px-4 py-8">
      <div className="flex flex-col items-center gap-5 text-center">
        <h1 className="text-[100px] font-semibold leading-none text-brand sm:text-[140px] lg:text-[164px]">
          404
        </h1>

        <h2 className="max-w-[900px] text-2xl font-semibold text-foreground sm:text-3xl lg:text-[46px]">
          Oops! This page is out of the race.
        </h2>

        <p className="text-sm text-muted-foreground sm:text-lg lg:text-[22px]">
          The page you are looking for could not be found.
        </p>

        <Link
          to="/"
          className="mt-2 flex h-[54px] items-center justify-center rounded-[16px] bg-brand px-9 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary sm:text-lg"
        >
          Back to Home
        </Link>
      </div>
    </section>
  );
}
