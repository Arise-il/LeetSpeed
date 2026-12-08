import { useState } from "react";

type UserAvatarProps = {
  username: string;
  avatarUrl?: string | null;
  className?: string;
};

export default function UserAvatar({
  username,
  avatarUrl,
  className = "",
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = avatarUrl?.trim();

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`}
      aria-hidden="true"
    >
      {url && failedUrl !== url ? (
        <img
          key={url}
          src={url}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(url)}
        />
      ) : (
        <span>{username.trim().charAt(0).toUpperCase() || "?"}</span>
      )}
    </div>
  );
}
