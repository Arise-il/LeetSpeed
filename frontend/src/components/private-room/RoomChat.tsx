import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ChevronDown, MessageCircle, Send } from "lucide-react";
import { socket } from "../../services/socket";

type ChatMessage = {
  id: string;
  roomId: number;
  senderId: number;
  senderName: string;
  text: string;
  sentAt: string;
};

type ChatSendAck = { ok: true } | { ok: false; code: string; message: string };

export default function RoomChat({ roomId, currentUserId }: {
  roomId: number;
  currentUserId: number;
}) {
  const panelId = useId();
  const [chat, setChat] = useState({
    open: false,
    unread: 0,
    messages: [] as ChatMessage[],
  });
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const historyRef = useRef<HTMLDivElement>(null);
  const { open, unread, messages } = chat;

  useEffect(() => {
    function receiveMessage(message: ChatMessage) {
      if (message.roomId !== roomId) return;

      setChat((current) => ({
        ...current,
        unread: current.unread + Number(!current.open && message.senderId !== currentUserId),
        messages: [...current.messages, message],
      }));
    }

    socket.on("room:chat:message", receiveMessage);
    return () => {
      socket.off("room:chat:message", receiveMessage);
    };
  }, [roomId, currentUserId]);

  useEffect(() => {
    const history = historyRef.current;
    if (open && history) history.scrollTop = history.scrollHeight;
  }, [open, messages]);

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sendingRef.current) return;
    if (!socket.connected) {
      setSendError("Chat is disconnected. Try again when the room reconnects.");
      return;
    }

    sendingRef.current = true;
    setSending(true);
    setSendError(null);
    try {
      const result: ChatSendAck = await socket.timeout(5000).emitWithAck("room:chat:send", { roomId, text });
      if (result.ok) {
        setDraft((current) => current.trim() === text ? "" : current);
      } else {
        setSendError(result.message);
      }
    } catch {
      setSendError("Message delivery couldn't be confirmed.");
    } finally {
      sendingRef.current = false;
      setSending(false);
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
                {messages.map((message) => {
                  const own = message.senderId === currentUserId;
                  return (
                    <li key={message.id} className={`flex flex-col ${own ? "items-end" : "items-start"}`}>
                      <span className="mb-1 text-xs text-muted-foreground">{own ? "You" : message.senderName}</span>
                      <p className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm [overflow-wrap:anywhere] ${own ? "bg-brand text-primary-foreground" : "bg-surface text-foreground"}`}>
                        {message.text}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {sendError && <p role="alert" className="px-3 pt-2 text-xs text-red-300">{sendError}</p>}
          <form onSubmit={sendMessage} aria-busy={sending} className="flex gap-2 p-3">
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
              disabled={sending || !draft.trim()}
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
