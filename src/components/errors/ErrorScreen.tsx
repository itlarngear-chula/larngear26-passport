import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import "./error-screen.css";

/**
 * Shared full-screen layout for the error pages (404, 500, 403, offline,
 * session expired). Design: "LG Passport · Error pages" artifact.
 *
 * - `cosmos`: navy starfield, for "something is wrong" screens.
 * - `swirl`: cream with the login paint swirls, for "you need to act"
 *   screens (offline, session expired), with the sticker heading.
 */
export type ErrorTone = "cosmos" | "swirl";

type ErrorScreenProps = {
  tone: ErrorTone;
  /** Big number above the title (404, 500, 403). */
  code?: string;
  title: string;
  description: ReactNode;
  art: ReactNode;
  /** Buttons pinned to the bottom. */
  actions: ReactNode;
  /** Slot in the top-left corner, e.g. a back button. */
  topLeft?: ReactNode;
  /** Small extra block under the description (reference code, account). */
  extra?: ReactNode;
  /** Small text under the buttons. */
  footnote?: ReactNode;
  titleId?: string;
  descriptionId?: string;
  className?: string;
};

const BACKGROUNDS: Record<ErrorTone, string> = {
  cosmos:
    "bg-background-900 bg-[url(/images/badges/bg-cosmos.png)] text-plain-cream",
  swirl: "bg-plain-cream bg-[url(/images/login-bg.png)] text-background-900",
};

export function ErrorScreen({
  tone,
  code,
  title,
  description,
  art,
  actions,
  topLeft,
  extra,
  footnote,
  titleId,
  descriptionId,
  className,
}: ErrorScreenProps) {
  return (
    <main
      className={cn(
        "flex min-h-dvh w-full flex-1 flex-col bg-cover bg-center bg-no-repeat font-sans",
        BACKGROUNDS[tone],
        className,
      )}
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-6 pb-10">
        <div className="h-11">{topLeft}</div>

        <div className="flex flex-1 flex-col items-center justify-center gap-7 py-6 text-center">
          {art}

          <div className="flex flex-col items-center gap-2">
            {code && (
              <p
                className={cn(
                  "font-th-decorative text-[4.5rem] leading-none font-bold",
                  code === "403" ? "text-plain-pink" : "text-plain-lavender",
                )}
              >
                {code}
              </p>
            )}
            <h1
              id={titleId}
              className={cn(
                "font-bold",
                tone === "swirl"
                  ? "error-sticker text-plain-lavender text-[2rem] leading-normal"
                  : "text-[1.625rem] leading-snug",
              )}
            >
              {title}
            </h1>
            <p
              id={descriptionId}
              className={cn(
                "max-w-[300px] text-[0.9375rem] leading-relaxed text-balance",
                tone === "swirl"
                  ? "bg-plain-cream/90 text-background-900 rounded-2xl px-4 py-3"
                  : "text-plain-cream/80",
              )}
            >
              {description}
            </p>
          </div>

          {extra}
        </div>

        <div className="flex flex-col gap-3">
          {actions}
          {footnote && (
            <p
              className={cn(
                "mt-1 text-center text-[0.8125rem] leading-normal",
                tone === "swirl"
                  ? "text-background-900/75"
                  : "text-plain-cream/70",
              )}
            >
              {footnote}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

type ActionKind = "primary" | "secondary" | "danger";

/** Button classes for ErrorScreen actions; works on <button> and <Link>. */
export function errorActionClass(tone: ErrorTone, kind: ActionKind) {
  const base =
    "flex items-center justify-center gap-2 rounded-full font-sans transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-cyan disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-5";
  if (kind === "primary") {
    return cn(
      base,
      "h-14 text-base font-bold active:scale-[0.98]",
      tone === "cosmos"
        ? "bg-plain-cream text-background-900 hover:bg-white"
        : "bg-background-900 text-plain-cream hover:bg-background-700",
    );
  }
  if (kind === "danger") {
    return cn(
      base,
      "border-plain-pink/55 text-plain-pink hover:bg-plain-pink/10 h-12 border text-[0.9375rem] font-semibold",
    );
  }
  return cn(
    base,
    "h-12 border text-[0.9375rem] font-semibold",
    tone === "cosmos"
      ? "border-plain-lavender/45 text-plain-cream hover:bg-plain-cream/10"
      : "border-background-900/30 text-background-900 bg-plain-cream/80 hover:bg-plain-cream",
  );
}
