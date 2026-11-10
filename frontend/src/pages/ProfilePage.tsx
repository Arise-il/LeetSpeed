const scrollbarStyle = {
  scrollbarWidth: "thin" as const,
  scrollbarColor: "#A9C7A6 #1D3438",
};

export default function ProfilePage() {
  return (
    <div
      className="h-full min-h-0 min-w-0 w-full overflow-y-auto"
      style={scrollbarStyle}
    >

      <div className="mx-auto flex min-h-full w-full max-w-[1366px] flex-col gap-4 p-3 sm:gap-5 sm:p-5 lg:p-6">
        {/* Profile information */}
        <section className="shrink-0 rounded-3xl border border-[#354F52] bg-[#1D3438] p-5 sm:p-7 xl:rounded-[35px] xl:px-10">
          
        </section>

      </div>

    </div>
  );
}
