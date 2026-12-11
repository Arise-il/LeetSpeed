import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ChevronDown, MessageCircle, Send } from "lucide-react";

type ChatMessage = {
  sender: string;
  text: string;
  incoming?: boolean;
};

export default function RoomChat() {
  const panelId = useId();
  const [chat, setChat] = useState({
    open: false,
    unread: 0,
    messages: [] as ChatMessage[],
  });
  const [draft, setDraft] = useState("");
  const replyTimer = useRef<number | null>(null);
  const historyRef = useRef<HTMLDivElement>(null);
  const { open, unread, messages } = chat;

  useEffect(() => {
    return () => {
      if (replyTimer.current !== null) window.clearTimeout(replyTimer.current);
    };
  }, []);

  useEffect(() => {
    const history = historyRef.current;
    if (open && history) history.scrollTop = history.scrollHeight;
  }, [open, messages]);

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    setChat((current) => ({
      ...current,
      messages: [...current.messages, { sender: "You", text }],
    }));
    setDraft("");

    // Send one simulated reply so the unread badge can be tried without a chat service.
    if (replyTimer.current === null) {
      replyTimer.current = window.setTimeout(() => {
        setChat((current) => ({
          ...current,
          unread: current.open ? 0 : current.unread + 1,
          messages: [
            ...current.messages,
            { sender: "Demo player", text: "Hey! Ready to race?", incoming: true },
          ],
        }));
      }, 3500);
    }
  }

  return (
    <aside
      aria-label="Room Chat"
      className="absolute inset-x-4 bottom-0 z-20 ml-auto max-w-[22rem] overflow-hidden rounded-t-2xl border border-b-0 border-border bg-surface shadow-2xl sm:right-6"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setChat((current) => ({ ...current, open: !current.open, unread: 0 }))}
        className="flex min-h-12 w-full items-center gap-2.5 px-4 text-left text-sm font-semibold text-foreground hover:bg-brand/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
      >
        <MessageCircle size={19} className="text-brand" aria-hidden="true" />
        <span className="flex-1">Room Chat</span>
        <span role="status">
          {unread > 0 && (
            <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs text-primary-foreground">
              {unread}<span className="sr-only"> unread {unread === 1 ? "message" : "messages"}</span>
            </span>
          )}
        </span>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className={`text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "" : "rotate-180"}`}
        />
      </button>

      <div
        id={panelId}
        inert={!open}
        className={`grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <p className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
            Chat preview · Try sending a message for a demo reply.
          </p>
          <div
            ref={historyRef}
            role="log"
            aria-label="Chat messages"
            className="h-[min(13rem,30dvh)] overflow-y-auto border-y border-border bg-background/30 px-4 py-3"
          >
            {messages.length === 0 ? (
              <p className="text-sm text-muted-foreground">No messages yet.</p>
            ) : (
              <ul className="space-y-3">
                {messages.map((message, index) => (
                  <li key={index} className={`flex flex-col ${message.incoming ? "items-start" : "items-end"}`}>
                    <span className="mb-1 text-xs text-muted-foreground">{message.sender}</span>
                    <p className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm [overflow-wrap:anywhere] ${message.incoming ? "bg-surface text-foreground" : "bg-brand text-primary-foreground"}`}>
                      {message.text}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form onSubmit={sendMessage} className="flex gap-2 p-3">
            <input
              aria-label="Message"
              placeholder="Type a message…"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={500}
              className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-brand"
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={!draft.trim()}
              className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand text-primary-foreground hover:enabled:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-40"
            >
              <Send size={17} aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
