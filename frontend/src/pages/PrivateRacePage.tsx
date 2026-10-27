
import RoomConfigForm from "../components/private-room/RoomConfigForm";

export default function PrivateRacePage() {
  return (
    <section className="h-full w-full overflow-y-auto overflow-x-hidden">
      <div className="mx-auto grid min-h-full max-w-[1470px] grid-cols-1 items-center gap-8 px-4 py-4 sm:px-8 xl:grid-cols-[1fr_minmax(0,600px)_1fr]">
        {/* Left decoration */}
        <div
          aria-hidden="true"
          className="hidden justify-self-start xl:block"
        >
          <div className="text-[32px] font-light leading-[1.3]">
            <p className="text-foreground">Type</p>
            <p className="text-brand">together.</p>
            <p className="text-foreground">Go</p>
            <p className="text-brand">further.</p>
          </div>
          <div className="mt-5 h-0.5 w-12 bg-brand" />
        </div>

        {/* Center content */}
        <div className="w-full max-w-[600px] justify-self-center">
          <div className="mb-4 text-center">
            <h1 className="text-3xl font-normal text-foreground sm:text-4xl">
              Create a <span className="text-brand">Private Race</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Customize your race and invite your friends.
            </p>
          </div>

          <div className="rounded-[35px] border border-border bg-surface p-5 sm:p-8 lg:p-10">
            <RoomConfigForm />
          </div>
        </div>

      </div>
    </section>
  );
}

