"use client";

import { Toast as RadixToast } from "radix-ui";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

/**
 * Short, temporary notifications ("Agent published").
 *
 * Wrap a page area in <ToastProvider>, then call `useToast().toast({...})`.
 * Error toasts are announced immediately ("assertive"); others wait for the
 * screen reader to finish ("polite"). Toasts pause while hovered or focused,
 * and F8 moves keyboard focus to them (Radix behaviour).
 *
 * Don't put the only copy of important information in a toast: it disappears.
 */
export type ToastVariant = "default" | "success" | "error";

export type ToastOptions = {
  title: string;
  description?: string;
  variant?: ToastVariant;
  /** Milliseconds before it closes. Default 5000. */
  duration?: number;
};

type ToastItem = ToastOptions & { id: number; open: boolean };

type ToastContextValue = { toast: (options: ToastOptions) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside <ToastProvider>.");
  }
  return ctx;
}

const variantClasses: Record<ToastVariant, string> = {
  default: "border-border",
  success: "border-l-4 border-border border-l-success",
  error: "border-l-4 border-border border-l-danger",
};

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback((options: ToastOptions) => {
    const id = nextId++;
    setItems((prev) => [...prev, { ...options, id, open: true }]);
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  function setOpen(id: number, open: boolean) {
    if (open) return;
    // Mark closed first (lets Radix finish), then drop it from the list.
    setItems((prev) =>
      prev.map((t) => (t.id === id ? { ...t, open: false } : t)),
    );
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 300);
  }

  return (
    <ToastContext.Provider value={value}>
      <RadixToast.Provider swipeDirection="right" label="Notification">
        {children}
        {items.map((item) => (
          <RadixToast.Root
            key={item.id}
            open={item.open}
            onOpenChange={(open) => setOpen(item.id, open)}
            duration={item.duration ?? 5000}
            type={item.variant === "error" ? "foreground" : "background"}
            className={cn(
              "relative flex w-full items-start gap-3 rounded-lg border bg-surface p-4 pr-10 text-foreground shadow-overlay",
              variantClasses[item.variant ?? "default"],
            )}
          >
            <div className="flex flex-col gap-1">
              <RadixToast.Title className="text-sm font-semibold">
                {item.title}
              </RadixToast.Title>
              {item.description && (
                <RadixToast.Description className="text-sm text-muted-foreground">
                  {item.description}
                </RadixToast.Description>
              )}
            </div>
            <RadixToast.Close
              aria-label="Dismiss notification"
              className="absolute top-3 right-3 flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        <RadixToast.Viewport className="fixed right-0 bottom-0 z-[60] m-0 flex w-full max-w-sm list-none flex-col gap-2 p-4 outline-none" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}
