import { AlertCircle, CloudOff } from "lucide-react";
import { cn } from "@/lib/cn";

type InlineErrorProps = {
  /** `dark` on navy pages (Board, Wrap, badge scan), `light` on cream. */
  tone: "dark" | "light";
  title: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Disables the button while a retry is in flight. */
  isRetrying?: boolean;
  className?: string;
};

/**
 * Stands in for a section whose data failed to load, so every page reads
 * the same way when something is missing. For a failed action (sending a
 * message) use InlineErrorRow instead.
 */
export function InlineError({
  tone,
  title,
  description,
  onRetry,
  retryLabel = "ลองใหม่",
  isRetrying = false,
  className,
}: InlineErrorProps) {
  const dark = tone === "dark";
  return (
    <div
      role="alert"
      className={cn(
        "flex w-full flex-col items-center gap-2.5 rounded-[20px] px-5 py-6 text-center font-sans",
        dark
          ? "bg-plain-cream/8 border-plain-lavender/35 text-plain-cream border"
          : "border-plain-lavender text-background-900 border-2 border-dashed bg-white",
        className,
      )}
    >
      {dark ? (
        <span className="bg-plain-pink mb-0.5 flex size-[52px] items-center justify-center rounded-full">
          <AlertCircle
            aria-hidden="true"
            className="text-background-900 size-[26px]"
          />
        </span>
      ) : (
        <CloudOff aria-hidden="true" className="text-background-400 size-10" />
      )}
      <p className="text-[1.0625rem] font-bold">{title}</p>
      {description && (
        <p
          className={cn(
            "text-[0.8125rem] leading-normal",
            dark ? "text-plain-cream/80" : "text-background-900/75",
          )}
        >
          {description}
        </p>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={isRetrying}
          className={cn(
            "focus-visible:outline-neon-cyan mt-1 h-11 rounded-full px-[22px] text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50",
            dark
              ? "bg-plain-cream text-background-900 hover:bg-white"
              : "bg-background-900 text-plain-cream hover:bg-background-700",
          )}
        >
          {isRetrying ? "กำลังลอง…" : retryLabel}
        </button>
      )}
    </div>
  );
}

type InlineErrorRowProps = {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
};

/** One-line pink strip for an action that failed, with a retry button. */
export function InlineErrorRow({
  message,
  onRetry,
  retryLabel = "ลองอีกครั้ง",
  className,
}: InlineErrorRowProps) {
  return (
    <div
      role="alert"
      className={cn(
        "bg-plain-pink-light text-background-900 flex items-center gap-2.5 rounded-[14px] px-3.5 py-3 font-sans",
        className,
      )}
    >
      <AlertCircle aria-hidden="true" className="size-5 shrink-0" />
      <span className="flex-1 text-[0.8125rem] font-semibold">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="bg-background-900 text-plain-cream focus-visible:outline-neon-cyan h-8 shrink-0 rounded-full px-3 text-xs font-bold focus-visible:outline-2"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}
