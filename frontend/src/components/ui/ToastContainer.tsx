import type { ToastItem, ToastKind } from "../../context/ToastContext";

type Props = {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
};

const appearance: Record<ToastKind, { accent: string; icon: string; label: string }> = {
  success: { accent: "text-primary", icon: "✓", label: "Success" },
  error: { accent: "text-red-300", icon: "!", label: "Error" },
  warning: { accent: "text-amber-300", icon: "!", label: "Warning" },
  info: { accent: "text-brand", icon: "i", label: "Information" },
};

export default function ToastContainer({ toasts, onDismiss }: Props) {
  if (!toasts.length) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-3 top-3 z-[300] flex flex-col items-end gap-3 sm:inset-x-auto sm:right-5 sm:top-5 sm:w-[min(420px,calc(100vw-2.5rem))]"
      aria-label="Application notifications"
    >
      {toasts.map((toast) => {
        const style = appearance[toast.kind];
        return (
          <div
            key={toast.id}
            role={toast.kind === "error" ? "alert" : "status"}
            className="pointer-events-auto w-full animate-[toast-enter_180ms_ease-out] rounded-xl border border-border bg-surface/95 p-4 text-foreground shadow-[0_16px_48px_rgba(0,0,0,0.35)] backdrop-blur-md"
          >
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-current/30 text-sm font-bold ${style.accent}`}
              >
                {style.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-5">{toast.title}</p>
                {toast.message && (
                  <p className="mt-1 text-sm leading-5 text-muted-foreground">
                    {toast.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label={`Dismiss ${style.label.toLowerCase()} notification`}
                className="-mr-1 -mt-1 flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span aria-hidden="true" className="text-xl leading-none">×</span>
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
