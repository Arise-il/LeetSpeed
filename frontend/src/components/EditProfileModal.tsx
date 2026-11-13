import {useRef, useState, useEffect} from "react";
import type { FormEvent, ChangeEvent } from "react";

type EditProfileModalProps = {
  displayName: string;
  avatarUrl: string | null;
  onClose: () => void;
  onSave: (displayName: string, avatarUrl: string | null) => Promise<void>;
};


export function EditProfileModal({ displayName, avatarUrl, onClose, onSave, }: EditProfileModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageRequest = useRef(0);
  const savingRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);

  // Draft values only become part of the profile when Save is clicked.
  const [draftName, setDraftName] = useState(displayName);
  const [draftAvatar, setDraftAvatar] = useState(avatarUrl);
  const [error, setError] = useState("");
  const [isReadingImage, setIsReadingImage] = useState(false);

  
  // A native modal dialog appears above the layout and traps keyboard focus.
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();

    return () => {
      // Ignore pending image reads after the popup closes.
      imageRequest.current += 1;
      dialog?.close();
    };
  }, []);
  
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = draftName.trim();

    if (!trimmedName) {
      setError("Please enter a display name.");
      return;
    }

    if (isReadingImage || savingRef.current) return;
    savingRef.current = true;
    setIsSaving(true);
    setError("");
    try {
      await onSave(trimmedName, draftAvatar);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "Could not save profile. Please retry.");
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    // Ignore any earlier image read if another file is selected.
    const requestId = ++imageRequest.current;
    setError("");
    setIsReadingImage(false);

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Choose an image smaller than 5 MB.");
      return;
    }

    setIsReadingImage(true);

    const reader = new FileReader();

    reader.onload = () => {
      if (requestId !== imageRequest.current) return;

      if (typeof reader.result === "string") {
        setDraftAvatar(reader.result);
      } else {
        setError("Could not read this image. Please try another.");
      }

      setIsReadingImage(false);
    };

    reader.onerror = () => {
      if (requestId !== imageRequest.current) return;

      setError("Could not read this image. Please try another.");
      setIsReadingImage(false);
    };

    reader.readAsDataURL(file);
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
        <form aria-busy={isSaving} onSubmit={handleSubmit} className="flex flex-col gap-5">
          {/* Popup heading and close button */}
        <div className="flex items-center justify-between gap-4">
          <h2 id="edit-profile-title" className="text-2xl font-semibold">
            Edit profile
          </h2>

          <button
            type="button"
            onClick={() => { if (!savingRef.current) onClose(); }}
            disabled={isSaving}
            aria-label="Close edit profile"
            className="flex size-10 items-center justify-center rounded-lg text-2xl hover:bg-white/10"
          >
            ×
          </button>
        </div>

        {/* Preview the selected image before saving */}
        <div className="flex flex-col items-center gap-3">
          <div className="size-24 overflow-hidden rounded-full bg-[#CAD2C5]">
            {draftAvatar ? (
              <img
                src={draftAvatar}
                alt="Profile preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-4xl font-semibold text-[#1D3438]">
                {draftName.trim().charAt(0).toUpperCase() || "?"}
              </div>
            )}
          </div>

          <label
            htmlFor="profile-image"
            className="text-sm font-medium"
          >
            Profile image
          </label>

          <input
            disabled={isSaving}
            id="profile-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
            aria-describedby="profile-image-help"
            className="
              w-full min-w-0 text-sm text-[#CAD2C5]
              file:mr-3 file:rounded-lg file:border-0
              file:bg-[#A9C7A6] file:px-3 file:py-2
              file:text-[#14282C]
            "
          />

          <p id="profile-image-help" className="text-xs text-[#AEACAC]">
            JPG, PNG, or WebP. Maximum 5 MB.
          </p>
        </div>

        {/* Editable display name; the username stays unchanged */}
        <div className="flex flex-col gap-2">
          <label htmlFor="profile-name" className="text-sm font-medium">
            Display name
          </label>

          <input
            disabled={isSaving}
            id="profile-name"
            type="text"
            value={draftName}
            onChange={(event) => setDraftName(event.target.value)}
            required
            maxLength={40}
            autoComplete="nickname"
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
            onClick={() => { if (!savingRef.current) onClose(); }}
            disabled={isSaving}
            className="rounded-xl border border-[#40595B] px-4 py-2.5 hover:bg-white/5"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={isSaving || isReadingImage || !draftName.trim()}
            className="
              rounded-xl bg-[#A9C7A6] px-4 py-2.5
              font-medium text-[#14282C]
              hover:bg-[#B9D7B6]
              disabled:cursor-not-allowed disabled:opacity-50
            "
          >
            {isSaving ? "Saving…" : isReadingImage ? "Reading image…" : "Save changes"}
          </button>
        </div>
        </form>
    </dialog>
  );
}