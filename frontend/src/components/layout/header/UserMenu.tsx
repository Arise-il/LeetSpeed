import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronDown,
  CircleUserRound,
  LogOut,
  LayoutDashboard,
  Users,
} from "lucide-react";

import UserAvatar from "../../ui/UserAvatar";
import { useAuth } from "../../../context/AuthContext";

export type HeaderUser = {
  name: string;
  eloRating: number;
  avatarUrl?: string | null;
};

type UserMenuProps = {
  user: HeaderUser;
  onSignOut: () => void;
};

export default function UserMenu({ user, onSignOut }: UserMenuProps) {
  const { isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="profile-dropdown"
        onClick={() => setOpen((current) => !current)}
        className="flex cursor-pointer items-center gap-3 rounded-xl p-2 transition-colors hover:bg-accent"
      >
        <UserAvatar
          username={user.name}
          avatarUrl={user.avatarUrl}
          className="size-10 bg-secondary font-semibold text-foreground"
        />

        <span className="text-left">
          <span className="block text-sm font-medium text-foreground">
            {user.name}
          </span>
          <span className="block text-xs text-muted-foreground">
            {user.eloRating} Rating
          </span>
        </span>

        <ChevronDown
          size={16}
          className={`text-foreground transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          id="profile-dropdown"
          className="absolute top-full right-0 z-50 mt-3 w-60 rounded-2xl border border-border bg-background p-2 shadow-2xl"
        >
          <Link
            to="/profile"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-xl p-3 text-foreground hover:bg-accent"
          >
            <CircleUserRound size={19} />
            Profile
          </Link>

          <Link
            to="/friends"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-xl p-3 text-foreground hover:bg-accent"
          >
            <Users size={19} />
            Friends
          </Link>

          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-xl p-3 text-primary hover:bg-accent"
            >
              <LayoutDashboard size={19} />
              Admin Dashboard
            </Link>
          )}

          <div className="my-2 border-t border-border" />

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="flex w-full cursor-pointer items-center gap-3 rounded-xl p-3 text-left text-red-400 hover:bg-accent"
          >
            <LogOut size={19} />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
