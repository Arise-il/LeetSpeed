import {useRef, useState, useEffect} from "react";
import type { FormEvent } from "react";

type EditProfileModalProps = {
  displayName: string;
  avatarUrl: string | null;
  onClose: () => void;
  onSave: (displayName: string, avatarUrl: string | null) => void;
};


export function EditProfileModal({ displayName, avatarUrl, onClose, onSave, }: EditProfileModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageRequest = useRef(0);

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
  
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = draftName.trim();

    if (!trimmedName) {
      setError("Please enter a display name.");
      return;
    }

    if (isReadingImage) return;

    onSave(trimmedName, draftAvatar);
  }
  
  return (
    <dialog
        ref={dialogRef}
        aria-labelledby="edit-profile-title"
        onCancel={(event) => {
          // Escape discards the draft, just like Cancel.
          event.preventDefault();
          onClose();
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
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          {/* Popup heading and close button */}
        <div className="flex items-center justify-between gap-4">
          <h2 id="edit-profile-title" className="text-2xl font-semibold">
            Edit profile
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit profile"
            className="flex size-10 items-center justify-center rounded-lg text-2xl hover:bg-white/10"
          >
            ×
          </button>
        </div>

        </form>
    </dialog>
  );
}