import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ChevronDown, MessageCircle, Send } from "lucide-react";
import { socket } from "../../services/socket";
import { cacheRoomChatMessage, loadRoomChat, type ChatMessage } from "../../services/roomChatStorage";

type ChatSendAck = { ok: true } | { ok: false; code: string; message: string };

export default function RoomChat({ roomId, currentUserId }: {
  roomId: number;
  currentUserId: number;
}) {
  const panelId = useId();
  const [chat, setChat] = useState(() => ({
    open: false,
    unread: 0,
    firstUnreadId: null as string | null,
    messages: loadRoomChat(currentUserId, roomId),
  }));
  const [draft, setDraft] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const historyRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLLIElement>(null);
  const followLatestRef = useRef(true);
  const { open, unread, firstUnreadId, messages } = chat;

  useEffect(() => {
    function receiveMessage(message: ChatMessage) {
      if (message.roomId !== roomId) return;
      cacheRoomChatMessage(currentUserId, message);

      setChat((current) => {
        if (current.messages.some((saved) => saved.id === message.id)) return current;
        const isUnread = !current.open && message.senderId !== currentUserId;
        return {
          ...current,
          unread: current.unread + Number(isUnread),
          firstUnreadId: current.firstUnreadId ?? (isUnread ? message.id : null),
          messages: [...current.messages, message],
        };
      });
    }

    socket.on("room:chat:message", receiveMessage);
    return () => {
      socket.off("room:chat:message", receiveMessage);
    };
  }, [roomId, currentUserId]);

  useLayoutEffect(() => {
    const history = historyRef.current;
    if (!open || !history) return;

    const divider = dividerRef.current;
    history.scrollTop = divider
      ? history.scrollTop + divider.getBoundingClientRect().top - history.getBoundingClientRect().top
      : history.scrollHeight;
    followLatestRef.current = history.scrollHeight - history.clientHeight - history.scrollTop <= 1;
  }, [open, firstUnreadId]);

  useLayoutEffect(() => {
    const history = historyRef.current;
    if (open && history && followLatestRef.current) {
      history.scrollTop = history.scrollHeight;
    }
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
        onClick={() => setChat((current) => ({
          ...current,
          open: !current.open,
          unread: 0,
          firstUnreadId: current.open ? null : current.firstUnreadId,
        }))}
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
            onScroll={(event) => {
              const history = event.currentTarget;
              followLatestRef.current = history.scrollHeight - history.clientHeight - history.scrollTop <= 1;
            }}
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
                    <Fragment key={message.id}>
                      {message.id === firstUnreadId && (
                        <li
                          ref={dividerRef}
                          className="flex items-center gap-2 text-xs font-semibold text-brand before:h-px before:flex-1 before:bg-current after:h-px after:flex-1 after:bg-current"
                        >
                          New messages
                        </li>
                      )}
                      <li className={`flex flex-col ${own ? "items-end" : "items-start"}`}>
                        <span className="mb-1 text-xs text-muted-foreground">{own ? "You" : message.senderName}</span>
                        <p className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm [overflow-wrap:anywhere] ${own ? "bg-brand text-primary-foreground" : "bg-surface text-foreground"}`}>
                          {message.text}
                        </p>
                      </li>
                    </Fragment>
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
