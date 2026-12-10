import { createContext } from "react";

export type ToastKind = "success" | "error" | "warning" | "info";

export type ToastOptions = {
  title: string;
  message?: string;
  kind?: ToastKind;
  /** Use null to keep a toast visible until dismissed. */
  duration?: number | null;
};

export type ToastItem = Required<Pick<ToastOptions, "title" | "kind">> &
  Pick<ToastOptions, "message"> & { id: number };

export type ToastContextValue = {
  showToast: (options: ToastOptions) => number;
  dismissToast: (id: number) => void;
};

export const ToastContext = createContext<ToastContextValue | null>(null);
