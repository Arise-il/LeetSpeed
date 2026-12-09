import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import ToastContainer from "../components/ui/ToastContainer";
import { ToastContext, type ToastItem, type ToastOptions } from "./ToastContext";

const DEFAULT_DURATION = 4500;
const MAX_VISIBLE = 3;

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismissToast = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) clearTimeout(timer);
    timers.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((options: ToastOptions): number => {
    const id = ++nextId.current;
    const toast: ToastItem = {
      id,
      title: options.title,
      message: options.message,
      kind: options.kind ?? "info",
    };

    setToasts((current) => [...current, toast].slice(-MAX_VISIBLE));

    const duration = options.duration === undefined ? DEFAULT_DURATION : options.duration;
    if (duration !== null) {
      const timer = setTimeout(() => dismissToast(id), Math.max(0, duration));
      timers.current.set(id, timer);
    }
    return id;
  }, [dismissToast]);

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      activeTimers.forEach(clearTimeout);
      activeTimers.clear();
    };
  }, []);

  const value = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </ToastContext.Provider>
  );
}
