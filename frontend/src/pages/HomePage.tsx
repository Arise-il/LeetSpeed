export default function HomePage() {
  return (
    <main className="box-border mx-auto flex h-full w-full min-h-0 min-w-0 flex-1 flex-col justify-evenly gap-4 overflow-y-auto px-6 py-3 text-[#cad2c5] [font-family:Inter,Arial,sans-serif] [&_*]:box-border [&_button]:cursor-pointer [&_button]:[font:inherit] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-[#cad2c5] [&_button:focus-visible]:outline-offset-4 max-[900px]:px-4 max-[900px]:py-2">
      <header className="shrink-0 text-center">
        <h1 className="m-0 text-[clamp(44px,4.3vw,72px)] font-normal leading-[1.08] tracking-tight">
          <span className="text-[#cad2c5] max-[520px]:block max-[520px]:text-[clamp(42px,10.5vw,54px)]">
            Type Faster.
          </span>{" "}
          <span className="text-[#84a98c] max-[520px]:mt-1 max-[520px]:block max-[520px]:text-[clamp(34px,8.5vw,44px)]">
            Improve daily
          </span>
        </h1>
        <p className="mx-auto mt-2 mb-0 max-w-[900px] text-[clamp(15px,1.3vw,22px)] leading-relaxed text-[#898989] max-[520px]:max-w-[340px]">
          Practice your typing, track your progress, and race players around the world.
        </p>
      </header>
    
    </main>
  );
}
