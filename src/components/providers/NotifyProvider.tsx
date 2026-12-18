"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import "@/styles/admin-theme.css";
import {
  resolveToastDurationMs,
  toNotifyPayload,
  type AdminToastInput,
  type AdminToastVariant,
  type LegacyAdminNotice,
} from "@/components/admin/ui/admin-ui-helpers";

export interface AdminToastItem extends AdminToastInput {
  id: string;
  durationMs: number;
}

export interface NotifyContextValue {
  toasts: ReadonlyArray<AdminToastItem>;
  notify: (input: AdminToastInput) => string;
  success: (
    title: string,
    options?: Omit<AdminToastInput, "type" | "title">,
  ) => string;
  error: (
    title: string,
    options?: Omit<AdminToastInput, "type" | "title">,
  ) => string;
  warning: (
    title: string,
    options?: Omit<AdminToastInput, "type" | "title">,
  ) => string;
  info: (
    title: string,
    options?: Omit<AdminToastInput, "type" | "title">,
  ) => string;
  dismiss: (id: string) => void;
  clear: () => void;
  /**
   * Returns an adapter matching the `onNotify` prop used by [03]-[06] Admin panels.
   */
  toNotifyCallback: () => (notice: LegacyAdminNotice) => void;
}

export const NotifyContext = createContext<NotifyContextValue | null>(null);

const MAX_VISIBLE_TOASTS = 4;

const VARIANT_STYLES: Record<
  AdminToastVariant,
  {
    iconBg: string;
    iconColor: string;
    actionColor: string;
  }
> = {
  success: {
    iconBg: "bg-[var(--admin-success-soft)]",
    iconColor: "text-[var(--admin-success)]",
    actionColor: "text-[var(--admin-success)] hover:underline",
  },
  error: {
    iconBg: "bg-[var(--admin-danger-soft)]",
    iconColor: "text-[var(--admin-danger)]",
    actionColor: "text-[var(--admin-danger)] hover:underline",
  },
  warning: {
    iconBg: "bg-[var(--admin-warning-soft)]",
    iconColor: "text-[var(--admin-warning)]",
    actionColor: "text-[var(--admin-warning)] hover:underline",
  },
  info: {
    iconBg: "bg-[var(--admin-info-soft)]",
    iconColor: "text-[var(--admin-info)]",
    actionColor: "text-[var(--admin-info)] hover:underline",
  },
};

function ToastIcon({ type }: { type: AdminToastVariant }) {
  if (type === "success") {
    return <CheckCircle2 className="h-4 w-4" aria-hidden="true" />;
  }
  if (type === "info") {
    return <Info className="h-4 w-4" aria-hidden="true" />;
  }
  return <AlertCircle className="h-4 w-4" aria-hidden="true" />;
}

export function NotifyProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Array<AdminToastItem>>([]);
  const timersRef = useRef<Map<string, number>>(new Map());
  const seqRef = useRef(0);

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clear = useCallback(() => {
    for (const timer of timersRef.current.values()) {
      window.clearTimeout(timer);
    }
    timersRef.current.clear();
    setToasts([]);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const notify = useCallback(
    (input: AdminToastInput): string => {
      seqRef.current += 1;
      const id = `admin-toast-${seqRef.current}`;
      const durationMs = resolveToastDurationMs(input.type, input.durationMs);
      const item: AdminToastItem = { ...input, id, durationMs };

      setToasts((prev) => {
        const next = [...prev, item];
        if (next.length > MAX_VISIBLE_TOASTS) {
          const removed = next.slice(0, next.length - MAX_VISIBLE_TOASTS);
          for (const old of removed) {
            const oldTimer = timersRef.current.get(old.id);
            if (oldTimer !== undefined) {
              window.clearTimeout(oldTimer);
              timersRef.current.delete(old.id);
            }
          }
          return next.slice(-MAX_VISIBLE_TOASTS);
        }
        return next;
      });

      if (durationMs > 0 && typeof window !== "undefined") {
        const timer = window.setTimeout(() => {
          dismiss(id);
        }, durationMs);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismiss],
  );

  const success = useCallback(
    (title: string, options?: Omit<AdminToastInput, "type" | "title">) =>
      notify({ ...options, type: "success", title }),
    [notify],
  );

  const error = useCallback(
    (title: string, options?: Omit<AdminToastInput, "type" | "title">) =>
      notify({ ...options, type: "error", title }),
    [notify],
  );

  const warning = useCallback(
    (title: string, options?: Omit<AdminToastInput, "type" | "title">) =>
      notify({ ...options, type: "warning", title }),
    [notify],
  );

  const info = useCallback(
    (title: string, options?: Omit<AdminToastInput, "type" | "title">) =>
      notify({ ...options, type: "info", title }),
    [notify],
  );

  const legacyCallback = useCallback(
    (notice: LegacyAdminNotice) => {
      notify(toNotifyPayload(notice));
    },
    [notify],
  );

  const toNotifyCallback = useCallback(() => legacyCallback, [legacyCallback]);

  const value = useMemo<NotifyContextValue>(
    () => ({
      toasts,
      notify,
      success,
      error,
      warning,
      info,
      dismiss,
      clear,
      toNotifyCallback,
    }),
    [toasts, notify, success, error, warning, info, dismiss, clear, toNotifyCallback],
  );

  const politeToasts = toasts.filter((t) => t.type !== "error");
  const alertToasts = toasts.filter((t) => t.type === "error");

  const renderToastCard = (toast: AdminToastItem) => {
    const styles = VARIANT_STYLES[toast.type];
    return (
      <div
        key={toast.id}
        role={toast.type === "error" ? "alert" : "status"}
        className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-4 py-3 text-[var(--admin-ink)] shadow-lg"
      >
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${styles.iconBg} ${styles.iconColor}`}
        >
          <ToastIcon type={toast.type} />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[var(--admin-ink)]">
            {toast.title}
          </p>
          {toast.description ? (
            <p className="mt-0.5 text-xs text-[var(--admin-ink-muted)]">
              {toast.description}
            </p>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {toast.action ? (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                dismiss(toast.id);
              }}
              className={`rounded-md px-1.5 py-1 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-[var(--admin-primary)] ${styles.actionColor}`}
            >
              {toast.action.label}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => dismiss(toast.id)}
            aria-label="ปิดการแจ้งเตือน"
            className="rounded-lg p-1 text-[var(--admin-ink-faint)] transition hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-ink)] focus-visible:outline-2 focus-visible:outline-[var(--admin-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <NotifyContext.Provider value={value}>
      {children}

      {/* Bottom-right notification stack */}
      <div
        aria-label="การแจ้งเตือนระบบผู้ดูแล"
        className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6 print:hidden"
      >
        <div
          aria-live="assertive"
          aria-atomic="false"
          className="flex flex-col gap-2.5"
        >
          {alertToasts.map(renderToastCard)}
        </div>
        <div
          aria-live="polite"
          aria-atomic="false"
          className="flex flex-col gap-2.5"
        >
          {politeToasts.map(renderToastCard)}
        </div>
      </div>
    </NotifyContext.Provider>
  );
}
