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

    </div>
  );
}
