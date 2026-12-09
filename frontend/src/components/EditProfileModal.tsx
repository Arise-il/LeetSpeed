import { useRef, useState, useEffect } from "react";
import type { FormEvent } from "react";

const avatarTypes = ["image/jpeg", "image/png", "image/webp"];
const maxAvatarSize = 2 * 1024 * 1024;

type EditProfileModalProps = {
  username: string;
  avatarUrl: string | null;
  onClose: () => void;
  onSave: (username: string, avatar: File | null) => Promise<void>;
};

export function EditProfileModal({
  username,
  avatarUrl,
  onClose,
  onSave,
}: EditProfileModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const savingRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  // Draft values only become part of the profile when Save is clicked.
  const [draftName, setDraftName] = useState(username);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState("");
  const [error, setError] = useState("");
  const isCheckingAvatar = avatar !== null && !previewUrl && !avatarError;
  const displayedAvatarUrl = previewUrl ?? avatarUrl;

  // A native modal dialog appears above the layout and traps keyboard focus.
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();

    return () => {
      dialog?.close();
    };
  }, []);

  useEffect(() => {
    if (!avatar) return;

    const url = URL.createObjectURL(avatar);
    const image = new Image();
    let isCurrent = true;
    image.src = url;

    void image.decode().then(
      () => {
        if (isCurrent) setPreviewUrl(url);
      },
      () => {
        if (isCurrent)
          setAvatarError(
            "This image could not be opened. Choose another photo.",
          );
      },
    );

    return () => {
      isCurrent = false;
      URL.revokeObjectURL(url);
    };
  }, [avatar]);

  function chooseAvatar(file: File | null) {
    setPreviewUrl(null);
    setAvatarError("");
    setError("");

    if (file) {
      if (!avatarTypes.includes(file.type)) {
        setAvatar(null);
        setAvatarError("Choose a JPG, PNG, or WebP image.");
        return;
      }
      if (file.size > maxAvatarSize) {
        setAvatar(null);
        setAvatarError("Choose an image no larger than 2 MB.");
        return;
      }
    }

    setAvatar(file);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current || avatarError || isCheckingAvatar) return;

    const trimmedName = draftName.trim();

    if (trimmedName.length < 3 || trimmedName.length > 30) {
      setError("Enter a username between 3 and 30 characters.");
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    setError("");
    try {
      await onSave(trimmedName, avatar);
    } catch (error: unknown) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not save profile. Please retry.",
      );
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="edit-profile-title"
      onCancel={(event) => {
        // Escape discards the draft, just like Cancel.
        event.preventDefault();
        if (!savingRef.current) onClose();
      }}
      className="
          fixed inset-0 m-auto
          max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md
          overflow-y-auto rounded-3xl
          border border-[#40595B] bg-[#1D3438]
          p-5 text-[#CAD2C5] shadow-2xl
          backdrop:bg-black/70 sm:p-7
        "
    >
      <form
        aria-busy={isSaving}
        onSubmit={handleSubmit}
        className="flex flex-col gap-5"
      >
        {/* Popup heading and close button */}
        <div className="flex items-center justify-between gap-4">
          <h2 id="edit-profile-title" className="text-2xl font-semibold">
            Edit profile
          </h2>

          <button
            type="button"
            onClick={() => {
              if (!savingRef.current) onClose();
            }}
            disabled={isSaving}
            aria-label="Close edit profile"
            className="flex size-10 items-center justify-center rounded-lg text-2xl hover:bg-white/10"
          >
            ×
          </button>
        </div>

        <div className="flex flex-col items-center gap-3">
          <div className="size-24 overflow-hidden rounded-full bg-[#CAD2C5]">
            {displayedAvatarUrl ? (
              <img
                src={displayedAvatarUrl}
                alt="Profile preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-4xl font-semibold text-[#1D3438]">
                {draftName.trim().charAt(0).toUpperCase() || "?"}
              </div>
            )}
          </div>

          <label htmlFor="profile-avatar" className="text-sm font-medium">
            Profile image
          </label>
          <input
            id="profile-avatar"
            type="file"
            accept={avatarTypes.join(",")}
            aria-describedby={
              avatarError
                ? "profile-avatar-help profile-avatar-error"
                : "profile-avatar-help"
            }
            aria-invalid={avatarError ? true : undefined}
            disabled={isSaving}
            onChange={(event) => chooseAvatar(event.target.files?.[0] ?? null)}
            className="w-full min-w-0 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#A9C7A6] file:px-3 file:py-2 file:text-[#14282C]"
          />
          <p id="profile-avatar-help" className="text-xs text-[#AEACAC]">
            JPG, PNG, or WebP up to 2 MB.
          </p>
          {avatarError && (
            <p
              id="profile-avatar-error"
              role="alert"
              className="text-sm text-[#F5A3A3]"
            >
              {avatarError}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="profile-name" className="text-sm font-medium">
            Username
          </label>

          <input
            disabled={isSaving}
            id="profile-name"
            type="text"
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            required
            minLength={3}
            maxLength={30}
            autoComplete="username"
            className="
              w-full rounded-xl border border-[#40595B]
              bg-[#14282C] px-4 py-3 text-base text-[#CAD2C5]
              outline-none focus:border-[#A9C7A6]
            "
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-[#F5A3A3]">
            {error}
          </p>
        )}

        {/* Cancel discards the draft; Save updates the profile state */}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              if (!savingRef.current) onClose();
            }}
            disabled={isSaving}
            className="rounded-xl border border-[#40595B] px-4 py-2.5 hover:bg-white/5"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={
              isSaving || isCheckingAvatar || !!avatarError || !draftName.trim()
            }
            className="
              rounded-xl bg-[#A9C7A6] px-4 py-2.5
              font-medium text-[#14282C]
              hover:bg-[#B9D7B6]
              disabled:cursor-not-allowed disabled:opacity-50
            "
          >
            {isSaving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
