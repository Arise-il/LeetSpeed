export type ChatMessage = {
  id: string;
  roomId: number;
  senderId: number;
  senderName: string;
  text: string;
  sentAt: string;
};

const MAX_CACHED_MESSAGES = 100;

function userPrefix(userId: number) {
  return `room-chat:${userId}:`;
}

function storageKey(userId: number, roomId: number) {
  return `${userPrefix(userId)}${roomId}`;
}

export function loadRoomChat(userId: number, roomId: number): ChatMessage[] {
  try {
    const saved = localStorage.getItem(storageKey(userId, roomId));
    if (saved === null) return [];

    const messages: unknown = JSON.parse(saved);
    if (!Array.isArray(messages)) return [];

    return messages.filter((message): message is ChatMessage =>
      message !== null &&
      typeof message === "object" &&
      message.roomId === roomId &&
      typeof message.id === "string" &&
      typeof message.senderId === "number" &&
      typeof message.senderName === "string" &&
      typeof message.text === "string" &&
      typeof message.sentAt === "string"
    ).slice(-MAX_CACHED_MESSAGES);
  } catch {
    return [];
  }
}

export function cacheRoomChatMessage(userId: number, message: ChatMessage) {
  try {
    const messages = loadRoomChat(userId, message.roomId);
    if (messages.some((saved) => saved.id === message.id)) return;

    localStorage.setItem(
      storageKey(userId, message.roomId),
      JSON.stringify([...messages, message].slice(-MAX_CACHED_MESSAGES)),
    );
  } catch {
    // Live chat still works when browser storage is unavailable or full.
  }
}

export function clearRoomChatCache(userId: number) {
  try {
    const prefix = userPrefix(userId);
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(prefix)) localStorage.removeItem(key);
    }
  } catch {
    // Signing out still works when browser storage is unavailable.
  }
}
