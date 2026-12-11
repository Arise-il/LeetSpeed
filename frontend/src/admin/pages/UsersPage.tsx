import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { getAdminUsers, getAdminUserDetails, updateAdminUserStatus } from "../services/adminApi";
import type { AdminUser, AdminUserDetails, AdminUsersResponse, UpdateUserStatusResponse } from "../types/admin";
import { getErrorMessage } from "../../services/apiError";
import UserAvatar from "../../components/ui/UserAvatar";

type UserDialog = { kind: "details" | "ban" | "unban"; user: AdminUser };
const PAGE_SIZE = 10;

const outlineButton = "cursor-pointer rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40";
const primaryButton = "cursor-pointer rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40";
const dangerButton = "cursor-pointer rounded-lg border border-red-400/60 px-4 py-2 text-sm font-medium text-red-300 transition-colors hover:bg-red-400/10 focus-visible:outline-2 focus-visible:outline-red-300 disabled:cursor-not-allowed disabled:opacity-40";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

// Native dialog: browser handles focus trapping and Escape.
function Modal({ title, children, onClose, busy = false }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="admin-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-4 text-foreground shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:p-8"
    >
      <h2 id="admin-dialog-title" className="mb-3 text-2xl font-semibold [overflow-wrap:anywhere]">{title}</h2>
      {children}
    </dialog>
  );
}

function UserStatus({ isBanned }: { isBanned: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 text-sm font-medium ${isBanned ? "text-red-300" : "text-primary"}`}>
      <span aria-hidden="true" className="size-2 rounded-full bg-current" />
      {isBanned ? "Banned" : "Active"}
    </span>
  );
}

function UserDetails({ user }: { user: AdminUserDetails }) {
  const details = [
    ["Username", user.username],
    ["Email", user.email],
    ["User ID", String(user.userId)],
    ["Role", user.role],
    ["Status", user.isBanned ? "Banned" : "Active"],
    ["Joined", formatDate(user.createdAt)],
  ];
  const stats = [
    ["Average WPM", user.stats.averageWpm],
    ["Best WPM", user.stats.bestWpm],
    ["Average accuracy", `${user.stats.averageAccuracy}%`],
    ["Total races", user.stats.totalRaces],
    ["Wins", user.stats.wins],
    ["Losses", user.stats.losses],
  ];

  return (
    <>
      <p className="mb-6 text-foreground/70">Account information and typing statistics.</p>
      <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {details.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-foreground/70">{label}</dt>
            <dd className="mt-1 [overflow-wrap:anywhere] font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <h3 className="mt-6 border-t border-border pt-5 text-lg font-semibold text-primary">Race statistics</h3>
      <dl className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-foreground/70">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function DetailsDialog({ userId, onClose }: { userId: number; onClose: () => void }) {
  const [details, setDetails] = useState<AdminUserDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadDetails() {
      try {
        const result = await getAdminUserDetails(userId, controller.signal);
        if (!controller.signal.aborted) setDetails(result);
      } catch (err) {
        if (!controller.signal.aborted) setError(getErrorMessage(err));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadDetails();
    return () => controller.abort();
  }, [userId, retry]);

  return (
    <Modal title="User details" onClose={onClose}>
      {loading ? <p role="status">Loading user details...</p> : error ? (
        <div role="alert" className="space-y-3 text-red-200">
          <p>{error}</p>
          <button type="button" className={outlineButton} onClick={() => {
            setError("");
            setLoading(true);
            setRetry((value) => value + 1);
          }}>Retry</button>
        </div>
      ) : details && <UserDetails user={details} />}
      <div className="mt-8 flex justify-end">
        <button type="button" onClick={onClose} className={outlineButton}>Close</button>
      </div>
    </Modal>
  );
}

function StatusDialog({ user, isBanned, onClose, onSuccess }: {
  user: AdminUser;
  isBanned: boolean;
  onClose: () => void;
  onSuccess: (result: UpdateUserStatusResponse) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function handleConfirm() {
    if (inFlight.current || (isBanned && user.role === "admin")) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      const result = await updateAdminUserStatus(user.userId, { isBanned });
      if (active.current) onSuccess(result);
    } catch (err) {
      if (active.current) setError(getErrorMessage(err));
    } finally {
      inFlight.current = false;
      if (active.current) setPending(false);
    }
  }

  return (
    <Modal title={`${isBanned ? "Ban" : "Unban"} ${user.username}?`} onClose={onClose} busy={pending}>
      <p className="text-foreground/80">
        {isBanned
          ? "This user will lose access to LeetSpeed until an administrator manually unbans them."
          : "This will restore access to LeetSpeed and allow the user to sign in again."}
      </p>
      {error && <p role="alert" className="mt-4 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
      <div className="mt-8 flex flex-wrap justify-end gap-3">
        <button type="button" autoFocus disabled={pending} onClick={onClose} className={outlineButton}>Cancel</button>
        <button type="button" disabled={pending} onClick={() => void handleConfirm()} className={isBanned ? "cursor-pointer rounded-lg bg-red-300 px-5 py-2.5 font-semibold text-background hover:bg-red-200 focus-visible:outline-2 focus-visible:outline-red-300 disabled:cursor-not-allowed disabled:opacity-40" : primaryButton}>
          {pending ? "Saving..." : isBanned ? "Ban user" : "Unban user"}
        </button>
      </div>
    </Modal>
  );
}

export default function UsersPage() {
  const [data, setData] = useState<AdminUsersResponse | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState({ page: 1, search: "", revision: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<UserDialog | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function loadUsers() {
      try {
        const result = await getAdminUsers({ page: query.page, limit: PAGE_SIZE, search: query.search }, controller.signal);
        if (controller.signal.aborted) return;
        // The last page may have disappeared if accounts changed on the server.
        const lastPage = Math.max(1, result.totalPages);
        if (query.page > lastPage) {
          setQuery((current) => ({ ...current, page: lastPage }));
          return;
        }
        setData(result);
        setLoading(false);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(getErrorMessage(err));
          setLoading(false);
        }
      }
    }
    void loadUsers();
    return () => controller.abort();
  }, [query]);

  function loadPage(page: number, search = query.search) {
    setLoading(true);
    setError("");
    setMessage("");
    setData(null);
    setQuery((current) => ({ page, search, revision: current.revision + 1 }));
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    loadPage(1, searchInput.trim());
  }

  function handleClearSearch() {
    setSearchInput("");
    loadPage(1, "");
  }

  function handleStatusSuccess(result: UpdateUserStatusResponse) {
    // Only update the row after the server confirms the status change.
    setData((current) => current ? {
      ...current,
      items: current.items.map((user) => user.userId === result.userId ? { ...user, isBanned: result.isBanned } : user),
    } : current);
    setMessage(`${dialog?.user.username ?? "User"} ${result.isBanned ? "has been banned" : "has been unbanned"}.`);
    setDialog(null);
  }

  const users = data?.items ?? [];
  const totalPages = data?.totalPages ?? 0;
  const currentPage = data?.page ?? query.page;
  const start = (currentPage - 1) * (data?.limit ?? PAGE_SIZE);

  function renderActions(user: AdminUser) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label={`View ${user.username}`} onClick={() => setDialog({ kind: "details", user })} className={outlineButton}>View</button>
        <button
          type="button"
          aria-label={`${user.isBanned ? "Unban" : "Ban"} ${user.username}`}
          disabled={user.role === "admin" && !user.isBanned}
          title={user.role === "admin" && !user.isBanned ? "Administrators cannot be banned" : undefined}
          onClick={() => setDialog({ kind: user.isBanned ? "unban" : "ban", user })}
          className={user.isBanned ? `${outlineButton} text-primary` : dangerButton}
        >
          {user.isBanned ? "Unban" : "Ban"}
        </button>
      </div>
    );
  }

  return (
    <section className="@container flex w-full min-w-0 flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold sm:text-4xl xl:text-5xl">User Management</h1>
        <p className="mt-3 text-base text-foreground/70 xl:text-lg">Search accounts and manage player access.</p>
      </header>

      <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-3">
        <label htmlFor="admin-user-search" className="sr-only">Search by username or email</label>
        <input
          id="admin-user-search"
          type="search"
          value={searchInput}
          maxLength={254}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search by username or email..."
          className="min-w-0 flex-1 basis-52 rounded-xl border border-border bg-surface px-4 py-3 text-foreground outline-none placeholder:text-foreground/60 focus:border-primary sm:max-w-xl"
        />
        <button type="submit" className={primaryButton}>Search</button>
        {(query.search || searchInput) && <button type="button" onClick={handleClearSearch} className={outlineButton}>Clear</button>}
      </form>

      {message && <p role="status" className="text-sm text-primary">{message}</p>}
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200"><p>Unable to load users: {error}</p><button type="button" className={outlineButton} onClick={() => loadPage(query.page)}>Retry</button></div>}

      {/* Switch layouts based on available content width, not viewport width. */}
      <div aria-busy={loading} className="@[880px]:hidden">
        {loading ? (
          <p role="status" className="rounded-xl border border-border bg-surface p-6 text-center text-foreground/70">Loading users...</p>
        ) : error ? (
          <p className="rounded-xl border border-border bg-surface p-6 text-center text-foreground/70">Users unavailable.</p>
        ) : users.length === 0 ? (
          <p className="rounded-xl border border-border bg-surface p-6 text-center text-foreground/70">No users found.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 @[600px]:grid-cols-2">
            {users.map((user) => (
          <li key={user.userId} className="min-w-0 rounded-xl border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatar username={user.username} avatarUrl={user.avatar} className="size-9 shrink-0 bg-secondary text-foreground" />
                <h2 className="min-w-0 font-semibold [overflow-wrap:anywhere]">{user.username}</h2>
              </div>
              <UserStatus isBanned={user.isBanned} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="col-span-2 min-w-0">
                <dt className="text-foreground/70">Email</dt>
                <dd className="mt-1 [overflow-wrap:anywhere]">{user.email}</dd>
              </div>
              <div>
                <dt className="text-foreground/70">Role</dt>
                <dd className={user.role === "admin" ? "mt-1 text-primary" : "mt-1"}>{user.role === "admin" ? "Admin" : "Player"}</dd>
              </div>
              <div>
                <dt className="text-foreground/70">Joined</dt>
                <dd className="mt-1">{formatDate(user.createdAt)}</dd>
              </div>
            </dl>
            <div className="mt-4 border-t border-border pt-3">{renderActions(user)}</div>
          </li>
            ))}
          </ul>
        )}
      </div>

      <div aria-busy={loading} className="hidden @[880px]:block min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-3 sm:p-5">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm xl:text-base">
            <caption className="sr-only">Registered users</caption>
            <thead className="bg-accent/60 text-primary">
              <tr>
                {["Username", "Email", "Role", "Status", "Joined", "Actions"].map((label) => (
                  <th key={label} scope="col" className="px-3 py-3 font-semibold">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-foreground/70"><span role="status">Loading users...</span></td></tr>
              ) : error ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-foreground/70">Users unavailable.</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-12 text-center text-foreground/70">No users found.</td></tr>
              ) : users.map((user) => (
                <tr key={user.userId} className="border-b border-border last:border-b-0 hover:bg-accent/20">
                  <th scope="row" className="px-3 py-3 font-medium">
                    <div className="flex items-center gap-3">
                      <UserAvatar username={user.username} avatarUrl={user.avatar} className="size-9 shrink-0 bg-secondary text-foreground" />
                      <span className="break-all">{user.username}</span>
                    </div>
                  </th>
                  <td className="break-all px-3 py-3 text-foreground/80">{user.email}</td>
                  <td className={`px-3 py-3 ${user.role === "admin" ? "text-primary" : "text-foreground/80"}`}>{user.role === "admin" ? "Admin" : "Player"}</td>
                  <td className="px-3 py-3"><UserStatus isBanned={user.isBanned} /></td>
                  <td className="whitespace-nowrap px-3 py-3 text-foreground/80">{formatDate(user.createdAt)}</td>
                  <td className="px-3 py-3">
                    {renderActions(user)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <nav aria-label="User table pagination" className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-foreground/70">
          {data ? `Showing ${users.length ? start + 1 : 0}–${users.length ? start + users.length : 0} of ${data.total} results` : loading ? "Loading results..." : "Results unavailable"}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={outlineButton} disabled={loading || !data || currentPage <= 1} onClick={() => loadPage(currentPage - 1)}>Previous</button>
          <span className="text-sm tabular-nums">Page {data ? (totalPages ? currentPage : 0) : "—"} of {data ? totalPages : "—"}</span>
          <button type="button" className={outlineButton} disabled={loading || !data || currentPage >= totalPages} onClick={() => loadPage(currentPage + 1)}>Next</button>
        </div>
      </nav>

      {dialog?.kind === "details" && <DetailsDialog key={dialog.user.userId} userId={dialog.user.userId} onClose={() => setDialog(null)} />}
      {dialog && dialog.kind !== "details" && <StatusDialog key={dialog.user.userId} user={dialog.user} isBanned={dialog.kind === "ban"} onClose={() => setDialog(null)} onSuccess={handleStatusSuccess} />}
    </section>
  );
}
