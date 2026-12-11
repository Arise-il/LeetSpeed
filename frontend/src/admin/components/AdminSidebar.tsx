import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const navigation = [
  { label: "Overview", path: "/admin" },
  { label: "Users", path: "/admin/users" },
  { label: "Paragraphs", path: "/admin/paragraphs" },
];

export default function AdminSidebar() {
  const { accessToken, logout } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    if (!accessToken) return;
    try {
      await logout(accessToken);
    } catch (error) {
      // AuthProvider already clears the local session and reports failure.
      console.error("Sign out failed:", error);
    } finally {
      navigate("/login", { replace: true });
    }
  }

  return (
    <aside className="relative flex shrink-0 flex-col gap-3 border-b border-border bg-[#112326] p-4 md:w-64 md:gap-8 md:border-r md:border-b-0 md:p-6 xl:w-72 2xl:w-80">
      <div className="border-b border-border pb-3 md:pb-6">
        <p className="text-2xl font-semibold md:text-3xl">
          Leet<span className="text-primary">Speed</span>
        </p>
        <p className="mt-1 text-xs tracking-widest text-foreground/70">
          ADMINISTRATION
        </p>
      </div>

      <nav aria-label="Admin navigation" className="flex flex-wrap gap-2 md:flex-col">
        <p className="mb-2 hidden text-xs font-semibold tracking-wider text-foreground/70 md:block">
          WORKSPACE
        </p>
        {navigation.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === "/admin"}
            className={({ isActive }) =>
              `rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary md:px-4 md:py-3 md:text-base ${
                isActive
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground hover:bg-surface"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-2 md:flex-col md:pt-4">
        <Link to="/" className="rounded-xl px-3 py-2 text-sm hover:bg-surface md:px-4 md:py-3 md:text-base">
          Back to game
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="cursor-pointer rounded-xl px-3 py-2 text-left text-sm text-red-300 hover:bg-red-400/10 md:px-4 md:py-3 md:text-base"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
