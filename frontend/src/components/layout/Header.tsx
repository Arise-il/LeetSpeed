import { useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  replace,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { Bell, ChevronDown, Menu, Users, X, Zap } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

import RaceDropdown from "./header/RaceDropdown";
import PrivateRaceModal from "./header/PrivateRaceModal";
import UserMenu, { type HeaderUser } from "./header/UserMenu";

export default function Header() {
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileRaceOpen, setMobileRaceOpen] = useState(false);
  const [raceOpen, setRaceOpen] = useState(false);
  const [privateModalOpen, setPrivateModalOpen] = useState(false);

  const raceRef = useRef<HTMLDivElement>(null);

  const {
    accessToken,
    user: currentUser,
    authLoading,
    userLoading,
    logout,
  } = useAuth();

  const isAuthenticated = Boolean(accessToken);

  const user: HeaderUser | null = currentUser
    ? {
        name: currentUser.username,
        rating: currentUser.rating,
      }
    : null;

  // const [user] = useState<HeaderUser | null>({
  //   name: "Othman",
  //   rating: 1200,
  // });

  useEffect(() => {
    setMobileOpen(false);
    setMobileRaceOpen(false);
    setRaceOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (raceRef.current && !raceRef.current.contains(event.target as Node)) {
        setRaceOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setRaceOpen(false);
        setMobileOpen(false);
        setMobileRaceOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function closeMenus() {
    setMobileOpen(false);
    setMobileRaceOpen(false);
    setRaceOpen(false);
  }

  function openPrivateRace() {
    closeMenus();
    setPrivateModalOpen(true);
  }

  function openQuickRace() {
    closeMenus();
    navigate("/race/quick");
  }

  async function handleSignOut() {
    try {
      navigate("/", { replace: true });
      await logout(accessToken!);
    } catch (error) {
      console.error("Sign-out failed:", error);
    }
  }

  const navigationClass = ({ isActive }: { isActive: boolean }) =>
    `relative py-2 text-lg transition-colors hover:text-primary ${
      isActive ? "text-primary" : "text-nav-foreground"
    }`;

  return (
    <>
      <header className="relative z-40 shrink-0 pt-4 lg:pt-[30px]">
        <div className="mx-auto flex w-full max-w-[1470px] items-center justify-between gap-4 px-5 pb-4 lg:px-8 lg:pb-5">
          <Link
            to="/"
            onClick={closeMenus}
            className="shrink-0 text-[26px] font-normal tracking-tight sm:text-[28px]"
          >
            <span className="text-foreground">Leet</span>
            <span className="text-brand">Speed</span>
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-8 lg:flex"
          >
            <NavLink to="/about" className={navigationClass}>
              {({ isActive }) => (
                <>
                  About us
                  {isActive && (
                    <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-primary" />
                  )}
                </>
              )}
            </NavLink>

            <NavLink to="/leaderboard" className={navigationClass}>
              {({ isActive }) => (
                <>
                  Leaderboard
                  {isActive && (
                    <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-primary" />
                  )}
                </>
              )}
            </NavLink>

            <div ref={raceRef}>
              <RaceDropdown
                open={raceOpen}
                onToggle={() => setRaceOpen((current) => !current)}
                onQuickRace={openQuickRace}
                onPrivateRace={openPrivateRace}
              />
            </div>
          </nav>

          <div className="hidden items-center gap-4 lg:flex">
            {user ? (
              <>
                <button
                  type="button"
                  aria-label="Notifications (not connected yet)"
                  disabled
                  className="rounded-xl p-2 text-foreground opacity-60"
                >
                  <Bell size={23} />
                </button>

                <UserMenu user={user} onSignOut={handleSignOut} />
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="flex h-[53px] w-[134px] items-center justify-center rounded-[17.5px] border border-border bg-accent/50 text-lg text-foreground transition-colors hover:bg-accent"
                >
                  Sign in
                </Link>

                <Link
                  to="/register"
                  className="flex h-[53px] w-[134px] items-center justify-center rounded-[17.5px] bg-primary text-lg text-primary-foreground transition-colors hover:bg-brand"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-header-menu"
            onClick={() => setMobileOpen((current) => !current)}
            className="flex size-11 cursor-pointer items-center justify-center rounded-xl border border-border text-foreground hover:bg-accent lg:hidden"
          >
            {mobileOpen ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>

        <div className="h-px w-full bg-border" />

        {mobileOpen && (
          <nav
            id="mobile-header-menu"
            aria-label="Mobile navigation"
            className="absolute top-full right-3 left-3 z-50 max-h-[calc(100dvh-110px)] overflow-y-auto rounded-2xl border border-border bg-background p-4 shadow-2xl sm:right-5 sm:left-auto sm:w-80 lg:hidden"
          >
            <div className="flex flex-col gap-1">
              <Link
                to="/about"
                onClick={closeMenus}
                className="rounded-xl px-3 py-3 text-foreground hover:bg-accent"
              >
                About us
              </Link>

              <Link
                to="/leaderboard"
                onClick={closeMenus}
                className="rounded-xl px-3 py-3 text-foreground hover:bg-accent"
              >
                Leaderboard
              </Link>

              <button
                type="button"
                aria-expanded={mobileRaceOpen}
                onClick={() => setMobileRaceOpen((current) => !current)}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-3 text-left text-foreground hover:bg-accent"
              >
                Race
                <ChevronDown
                  size={18}
                  className={`transition-transform ${
                    mobileRaceOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {mobileRaceOpen && (
                <div className="ml-3 space-y-1 border-l border-border pl-3">
                  <button
                    type="button"
                    onClick={openQuickRace}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left text-foreground hover:bg-accent"
                  >
                    <Zap size={18} className="text-primary" />
                    Quick Race
                  </button>

                  <button
                    type="button"
                    onClick={openPrivateRace}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left text-foreground hover:bg-accent"
                  >
                    <Users size={18} className="text-primary" />
                    Private Race
                  </button>
                </div>
              )}
            </div>

            <div className="mt-3 border-t border-border pt-4">
              {user ? (
                <div className="space-y-1">
                  <p className="px-3 pb-2 text-sm text-muted-foreground">
                    {user.name} · {user.rating} rating
                  </p>

                  <Link
                    to="/profile"
                    onClick={closeMenus}
                    className="block rounded-xl px-3 py-3 text-foreground hover:bg-accent"
                  >
                    Profile
                  </Link>

                  <Link
                    to="/friends"
                    onClick={closeMenus}
                    className="block rounded-xl px-3 py-3 text-foreground hover:bg-accent"
                  >
                    Friends
                  </Link>

                  <Link
                    to="/settings"
                    onClick={closeMenus}
                    className="block rounded-xl px-3 py-3 text-foreground hover:bg-accent"
                  >
                    Settings
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      closeMenus();
                      handleSignOut();
                    }}
                    className="w-full cursor-pointer rounded-xl px-3 py-3 text-left text-red-400 hover:bg-accent"
                  >
                    Sign out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/login"
                    onClick={closeMenus}
                    className="rounded-xl border border-border bg-accent/50 px-3 py-3 text-center text-foreground"
                  >
                    Sign in
                  </Link>

                  <Link
                    to="/register"
                    onClick={closeMenus}
                    className="rounded-xl bg-primary px-3 py-3 text-center text-primary-foreground"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </nav>
        )}
      </header>

      {privateModalOpen && (
        <PrivateRaceModal onClose={() => setPrivateModalOpen(false)} />
      )}
    </>
  );
}
