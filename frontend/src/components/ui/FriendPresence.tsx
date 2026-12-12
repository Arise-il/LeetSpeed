import type { Friend } from "../../types/friends";
import UserAvatar from "./UserAvatar";

type OnlineStatus = Friend["isOnline"];

export function FriendPresence({ isOnline }: { isOnline: OnlineStatus }) {
  return (
    <span className={isOnline === true ? "text-green-400" : "text-muted-foreground"}>
      {isOnline === true ? "Online" : isOnline === false ? "Offline" : "Status unknown"}
    </span>
  );
}

export function FriendAvatar({ friend, className }: {
  friend: Friend;
  className: string;
}) {
  return (
    <span className="relative inline-flex shrink-0">
      <UserAvatar
        username={friend.username}
        avatarUrl={friend.avatarUrl}
        className={className}
      />
      <span
        aria-hidden="true"
        className={`absolute bottom-0 right-0 size-3 rounded-full border-2 border-surface ${
          friend.isOnline === true ? "bg-green-400" :
          friend.isOnline === false ? "bg-gray-500" : "bg-surface ring-1 ring-gray-500"
        }`}
      />
    </span>
  );
}
