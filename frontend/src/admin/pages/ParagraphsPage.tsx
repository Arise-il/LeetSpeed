import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Plus } from "lucide-react";
import {
  getAdminParagraphs,
  createAdminParagraph,
  updateAdminParagraph,
  deleteAdminParagraph,
} from "../services/adminApi";
import type { AdminParagraph, AdminParagraphsResponse, ParagraphDifficulty } from "../types/admin";
import { ApiError, getErrorMessage } from "../../services/apiError";

import { validateParagraph } from "../utils/paragraphValidation";

const PAGE_SIZE = 10;
const difficulties: ParagraphDifficulty[] = ["easy", "medium", "hard"];
type DifficultyFilter = "all" | ParagraphDifficulty;
type ParagraphDialog =
  | { kind: "add" }
  | { kind: "edit" | "delete"; paragraph: AdminParagraph };

const outlineButton = "cursor-pointer rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40";
const primaryButton = "cursor-pointer rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40";
const dangerButton = "cursor-pointer rounded-lg border border-red-400/60 px-4 py-2 text-sm font-medium text-red-300 transition-colors hover:bg-red-400/10 focus-visible:outline-2 focus-visible:outline-red-300 disabled:cursor-not-allowed disabled:opacity-40";
const fieldClass = "rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none placeholder:text-foreground/60 focus:border-primary disabled:opacity-60";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}

function DifficultyLabel({ difficulty }: { difficulty: ParagraphDifficulty }) {
  const colors = {
    easy: "text-primary bg-primary/10",
    medium: "text-amber-300 bg-amber-300/10",
    hard: "text-red-300 bg-red-300/10",
  };
  return <span className={`inline-flex rounded-full px-3 py-1 text-sm font-medium capitalize ${colors[difficulty]}`}>{difficulty}</span>;
}

function Modal({ title, children, onClose, busy }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy: boolean;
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
      aria-labelledby="paragraph-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-2xl border border-border bg-surface p-4 text-foreground shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:p-8"
    >
      <h2 id="paragraph-dialog-title" className="mb-3 text-2xl font-semibold">{title}</h2>
      {children}
    </dialog>
  );
}

function ParagraphForm({ paragraph, onClose, onSuccess, onRefresh }: {
  paragraph?: AdminParagraph;
  onClose: () => void;
  onSuccess: (message: string, createdDifficulty?: ParagraphDifficulty) => void;
  onRefresh: () => void;
}) {
  const [text, setText] = useState(paragraph?.text ?? "");
  const [difficulty, setDifficulty] = useState<ParagraphDifficulty>(paragraph?.difficulty ?? "easy");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const inFlight = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  const trimmed = text.trim();
  const validation = validateParagraph(text, difficulty);
  const unchanged = !!paragraph && trimmed === paragraph.text && difficulty === paragraph.difficulty;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || unchanged || stale) return;
    if (validation.blocking.length) {
      setError(validation.blocking.join(" "));
      return;
    }
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      if (paragraph) {
        // Send only changed fields. The backend requires at least one.
        await updateAdminParagraph(paragraph.paragraphId,
          trimmed !== paragraph.text
            ? { text: trimmed, ...(difficulty !== paragraph.difficulty ? { difficulty } : {}) }
            : { difficulty });
        if (active.current) onSuccess("Paragraph updated successfully.");
      } else {
        const created = await createAdminParagraph({ text: trimmed, difficulty });
        if (active.current) onSuccess("Paragraph created successfully.", created.difficulty);
      }
    } catch (err) {
      if (active.current) {
        if (paragraph && err instanceof ApiError && (err.status === 404 || err.status === 409)) {
          setStale(true);
          onRefresh();
          setError(err.status === 404
            ? "This paragraph no longer exists. The list has been refreshed. Copy your draft before closing."
            : "This paragraph may have changed. The list is refreshing. Copy your draft, close this form and reopen the current record before retrying.");
        } else if (err instanceof ApiError && err.status === 403) {
          setError("You do not have permission to save paragraphs.");
        } else {
          setError(getErrorMessage(err));
        }
      }
    } finally {
      inFlight.current = false;
      if (active.current) setPending(false);
    }
  }

  return (
    <Modal title={paragraph ? "Edit paragraph" : "Add paragraph"} onClose={onClose} busy={pending}>
      <p className="mb-6 text-foreground/70">Choose a difficulty and write or paste the typing paragraph.</p>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="paragraph-difficulty" className="mb-2 block font-medium">Difficulty</label>
          <select id="paragraph-difficulty" value={difficulty} disabled={pending} onChange={(event) => { setDifficulty(event.target.value as ParagraphDifficulty); if (!stale) setError(""); }} className={`${fieldClass} w-full capitalize`}>
            {difficulties.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="paragraph-text" className="mb-2 block font-medium">Paragraph text</label>
          <textarea id="paragraph-text" required rows={7} value={text} disabled={pending} aria-describedby="paragraph-requirements" onChange={(event) => { setText(event.target.value); if (!stale) setError(""); }} placeholder="Write or paste your paragraph here..." className={`${fieldClass} w-full resize-y`} />
          <p className="mt-2 text-sm text-foreground/70">{validation.characters} characters · Required · Single line</p>
          <div id="paragraph-requirements" className="mt-4 rounded-xl border border-border bg-background p-3 sm:p-4">
            <h3 className="font-semibold capitalize text-primary">{difficulty} requirements</h3>
            <p className="mt-1 text-xs text-foreground/70">Live estimates; the server makes the final decision.</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {validation.checks.map((check) => {
                const status = !trimmed ? "pending" : check.passed ? "passed" : "failed";
                const color = status === "pending" ? "text-foreground/60" : status === "passed" ? "text-primary" : "text-red-300";
                const symbol = status === "pending" ? "○" : status === "passed" ? "✓" : "✕";

                return (
                  <li key={check.label} className={color}>
                    <span aria-hidden="true">{symbol}</span>{" "}
                    <span className="sr-only">{status}: </span>
                    {check.label}
                  </li>
                );
              })}
            </ul>
            {trimmed && validation.blocking.length > 0 && <p className="mt-3 text-sm text-red-200">{validation.blocking.join(" ")}</p>}
          </div>
          {paragraph && difficulty !== paragraph.difficulty && trimmed === paragraph.text && (
            <p className="mt-3 text-sm text-amber-300">The existing text must meet the new difficulty. You can edit both fields together.</p>
          )}
          {unchanged && <p className="mt-3 text-sm text-foreground/70">Change the text or difficulty before saving.</p>}
        </div>
        {error && <p role="alert" className="rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button type="button" disabled={pending} onClick={onClose} className={outlineButton}>Cancel</button>
          <button type="submit" disabled={pending || validation.blocking.length > 0 || unchanged || stale} className={primaryButton}>{pending ? "Saving..." : paragraph ? "Save changes" : "Add paragraph"}</button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ paragraph, onClose, onSuccess }: {
  paragraph: AdminParagraph;
  onClose: () => void;
  onSuccess: (message: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function handleDelete() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    try {
      await deleteAdminParagraph(paragraph.paragraphId);
      if (active.current) onSuccess("Paragraph deleted successfully.");
    } catch (err) {
      if (active.current) setError(getErrorMessage(err));
    } finally {
      inFlight.current = false;
      if (active.current) setPending(false);
    }
  }

  return (
    <Modal title="Delete paragraph?" onClose={onClose} busy={pending}>
      <p className="text-foreground/80">Are you sure you want to delete this paragraph? This action cannot be undone.</p>
      <div className="mt-4 rounded-xl border border-border bg-background p-4">
        <DifficultyLabel difficulty={paragraph.difficulty} />
        <p className="mt-3 line-clamp-4 whitespace-pre-wrap [overflow-wrap:anywhere]">{paragraph.text}</p>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
      <div className="mt-8 flex flex-wrap justify-end gap-3">
        <button type="button" autoFocus disabled={pending} onClick={onClose} className={outlineButton}>Cancel</button>
        <button type="button" disabled={pending} onClick={() => void handleDelete()} className="cursor-pointer rounded-lg bg-red-300 px-5 py-2.5 font-semibold text-background hover:bg-red-200 focus-visible:outline-2 focus-visible:outline-red-300 disabled:cursor-not-allowed disabled:opacity-40">{pending ? "Deleting..." : "Delete paragraph"}</button>
      </div>
    </Modal>
  );
}

export default function ParagraphsPage() {
  const [query, setQuery] = useState<{ page: number; difficulty: DifficultyFilter; revision: number }>({ page: 1, difficulty: "all", revision: 0 });
  const [data, setData] = useState<AdminParagraphsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [dialog, setDialog] = useState<ParagraphDialog | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadParagraphs() {
      try {
        const result = await getAdminParagraphs({
          page: query.page,
          limit: PAGE_SIZE,
          ...(query.difficulty !== "all" ? { difficulty: query.difficulty } : {}),
        }, controller.signal);
        if (controller.signal.aborted) return;
        // After deleting the last row, move to the last remaining page.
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
    void loadParagraphs();
    return () => controller.abort();
  }, [query]);

  function loadPage(page: number, difficulty = query.difficulty, notice = "") {
    setLoading(true);
    setError("");
    setMessage(notice);
    setData(null);
    setQuery((current) => ({ page, difficulty, revision: current.revision + 1 }));
  }

  function handleSuccess(notice: string, createdDifficulty?: ParagraphDifficulty) {
    setDialog(null);
    // New paragraphs are sorted newest first. Make the new row visible even
    // if the previous filter would hide it.
    if (createdDifficulty) {
      const filter = query.difficulty === "all" ? "all" : createdDifficulty;
      loadPage(1, filter, notice);
    } else {
      loadPage(query.page, query.difficulty, notice);
    }
  }

  const paragraphs = data?.items ?? [];
  const currentPage = data?.page ?? query.page;
  const totalPages = data?.totalPages ?? 0;
  const start = (currentPage - 1) * (data?.limit ?? PAGE_SIZE);

  function renderActions(paragraph: AdminParagraph) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-label={`Edit paragraph ${paragraph.paragraphId}`} onClick={() => setDialog({ kind: "edit", paragraph })} className={outlineButton}>Edit</button>
        <button type="button" aria-label={`Delete paragraph ${paragraph.paragraphId}`} onClick={() => setDialog({ kind: "delete", paragraph })} className={dangerButton}>Delete</button>
      </div>
    );
  }

  return (
    <section className="@container flex w-full min-w-0 flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold sm:text-4xl xl:text-5xl">Paragraph Management</h1>
          <p className="mt-3 text-base text-foreground/70 xl:text-lg">Manage typing paragraphs and their difficulty levels.</p>
        </div>
        <button type="button" onClick={() => setDialog({ kind: "add" })} className={`${primaryButton} inline-flex items-center gap-2`}><Plus size={20} /> Add paragraph</button>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="difficulty-filter" className="font-medium">Difficulty</label>
        <select id="difficulty-filter" value={query.difficulty} onChange={(event) => loadPage(1, event.target.value as DifficultyFilter)} className={`${fieldClass} w-auto min-w-40`}>
          <option value="all">All difficulties</option>
          {difficulties.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
        </select>
      </div>

      {message && <p role="status" className="text-sm text-primary">{message}</p>}
      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200"><p>Unable to load paragraphs: {error}</p><button type="button" className={outlineButton} onClick={() => loadPage(query.page, query.difficulty, message)}>Retry</button></div>}

      {/* Switch layouts based on available content width, not viewport width. */}
      <div aria-busy={loading} className="@[760px]:hidden">
        {loading ? (
          <p role="status" className="rounded-xl border border-border bg-surface p-6 text-center text-foreground/70">Loading paragraphs...</p>
        ) : error ? (
          <p className="rounded-xl border border-border bg-surface p-6 text-center text-foreground/70">Paragraphs unavailable.</p>
        ) : paragraphs.length === 0 ? (
          <p className="rounded-xl border border-border bg-surface p-6 text-center text-foreground/70">No paragraphs found.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 @[600px]:grid-cols-2">
            {paragraphs.map((paragraph) => (
          <li key={paragraph.paragraphId} className="min-w-0 rounded-xl border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <DifficultyLabel difficulty={paragraph.difficulty} />
              <span className="text-sm text-foreground/70">{formatDate(paragraph.createdAt)}</span>
            </div>
            <p className="mt-4 line-clamp-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{paragraph.text}</p>
            <div className="mt-4 border-t border-border pt-3">{renderActions(paragraph)}</div>
          </li>
            ))}
          </ul>
        )}
      </div>

      <div aria-busy={loading} className="hidden @[760px]:block min-w-0 overflow-hidden rounded-2xl border border-border bg-surface p-3 sm:p-5">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm xl:text-base">
            <caption className="sr-only">Typing paragraphs</caption>
            <thead className="bg-accent/60 text-primary">
              <tr>
                {["Paragraph", "Difficulty", "Created", "Actions"].map((label) => <th key={label} scope="col" className="px-3 py-3 font-semibold">{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="px-4 py-12 text-center text-foreground/70"><span role="status">Loading paragraphs...</span></td></tr>
              ) : error ? (
                <tr><td colSpan={4} className="px-4 py-12 text-center text-foreground/70">Paragraphs unavailable.</td></tr>
              ) : paragraphs.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-12 text-center text-foreground/70">No paragraphs found.</td></tr>
              ) : paragraphs.map((paragraph) => (
                <tr key={paragraph.paragraphId} className="border-b border-border last:border-b-0 hover:bg-accent/20">
                  <th scope="row" className="w-full min-w-[260px] max-w-[560px] px-3 py-4 font-normal">
                    <p className="line-clamp-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{paragraph.text}</p>
                  </th>
                  <td className="px-3 py-4"><DifficultyLabel difficulty={paragraph.difficulty} /></td>
                  <td className="whitespace-nowrap px-3 py-4 text-foreground/80">{formatDate(paragraph.createdAt)}</td>
                  <td className="px-3 py-4">
                    {renderActions(paragraph)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <nav aria-label="Paragraph table pagination" className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-foreground/70">{data ? `Showing ${paragraphs.length ? start + 1 : 0}–${paragraphs.length ? start + paragraphs.length : 0} of ${data.total} results` : loading ? "Loading results..." : "Results unavailable"}</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" disabled={loading || !data || currentPage <= 1} onClick={() => loadPage(currentPage - 1)} className={outlineButton}>Previous</button>
          <span className="text-sm tabular-nums">Page {data ? (totalPages ? currentPage : 0) : "—"} of {data ? totalPages : "—"}</span>
          <button type="button" disabled={loading || !data || currentPage >= totalPages} onClick={() => loadPage(currentPage + 1)} className={outlineButton}>Next</button>
        </div>
      </nav>

      {dialog?.kind === "add" && <ParagraphForm onClose={() => setDialog(null)} onSuccess={handleSuccess} onRefresh={() => loadPage(query.page)} />}
      {dialog?.kind === "edit" && <ParagraphForm key={dialog.paragraph.paragraphId} paragraph={dialog.paragraph} onClose={() => setDialog(null)} onSuccess={handleSuccess} onRefresh={() => loadPage(query.page)} />}
      {dialog?.kind === "delete" && <DeleteDialog key={dialog.paragraph.paragraphId} paragraph={dialog.paragraph} onClose={() => setDialog(null)} onSuccess={handleSuccess} />}
    </section>
  );
}
