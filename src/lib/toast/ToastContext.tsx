"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { siteConfig } from "@/config/site.config";
import { cn } from "@/lib/utils/cn";

type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  push: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const push = useCallback((message: string, variant: ToastVariant = "info") => {
    const id = crypto.randomUUID();
    setToasts((current) => [...current, { id, message, variant }]);
    setTimeout(() => {
      setToasts((current) => current.filter((t) => t.id !== id));
    }, siteConfig.toastDurationMs);
  }, []);

  const value = useMemo(() => ({ push }), [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "min-w-[260px] max-w-sm rounded-lg border px-4 py-3 text-sm shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2",
              toast.variant === "success" && "border-emerald-800 bg-emerald-950/90 text-emerald-200",
              toast.variant === "error" && "border-red-800 bg-red-950/90 text-red-200",
              toast.variant === "info" && "border-neutral-700 bg-neutral-900/90 text-neutral-200",
            )}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within <ToastProvider>.");
  return ctx;
}
