import {useRef} from "react";

type EditProfileModalProps = {
  displayName: string;
  avatarUrl: string | null;
  onClose: () => void;
  onSave: (displayName: string, avatarUrl: string | null) => void;
};


export function EditProfileModal({
  displayName,
  avatarUrl,
  onClose,
  onSave,
}: EditProfileModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);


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
    </dialog>
  );
}