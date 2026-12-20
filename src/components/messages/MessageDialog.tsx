"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type MessageDialogProps = {
  /** Read by screen readers. Focus moves to the dialog when it changes. */
  label: string;
  /** Called on Esc. */
  onClose: () => void;
  /** While sending: the dialog cannot be closed. */
  isBusy?: boolean;
  /** Dims what is behind the dialog. */
  hasBackdrop?: boolean;
  className?: string;
  children: ReactNode;
};

/**
 * White card over the page, used by the composer, its confirm step and the
 * profile popups.
 *
 * Not <dialog>.showModal(): it would cover the "session expired" modal and
 * toasts. A tap outside does not close it, so typed text is not lost.
 */
export function MessageDialog({
  label,
  onClose,
  isBusy = false,
  hasBackdrop = false,
  className,
  children,
}: MessageDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Give focus back to the button that opened the dialog, unless something
  // else took it meanwhile, e.g. the "session expired" modal.
  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    return () => {
      const active = document.activeElement;
      const isFocusFree = active === document.body || dialog?.contains(active);
      if (isFocusFree && opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  useEffect(() => dialogRef.current?.focus(), [label]);

  // The button that was pressed is disabled while sending and loses the focus.
  useEffect(() => {
    if (isBusy) dialogRef.current?.focus();
  }, [isBusy]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // defaultPrevented: Esc was already used inside, e.g. to close a dropdown.
    if (event.key === "Escape" && !event.defaultPrevented && !isBusy) onClose();
    if (event.key === "Tab") keepFocusInside(event);
  }

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className={cn(
        "fixed inset-0 z-40 flex items-center justify-center p-3 outline-none",
        hasBackdrop && "bg-background-900/60",
      )}
    >
      {/* key: start at the top again when the content changes. shrink-0: on a
          short screen the card scrolls, instead of squeezing its buttons. */}
      <div
        key={label}
        className={cn(
          "border-neon-navy bg-base-white relative flex max-h-full w-full max-w-[378px] flex-col overflow-y-auto overscroll-contain rounded-[25px] border-3 py-[19px] *:shrink-0",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

// What Tab can reach. Disabled controls are skipped: focus() on them does
// nothing, so a disabled first or last element would let focus escape. So are
// those with tabindex -1, e.g. the avatars that are not chosen.
const TABBABLE = [
  "a[href]",
  "button:enabled",
  "input:enabled",
  "select:enabled",
  "textarea:enabled",
  "[tabindex]",
]
  .map((selector) => `${selector}:not([tabindex="-1"])`)
  .join(", ");

/**
 * Keeps Tab inside the aria-modal dialog: Tab on the last element goes to
 * the first one, and Shift+Tab the reverse.
 */
function keepFocusInside(event: KeyboardEvent<HTMLDivElement>) {
  const dialog = event.currentTarget;
  const active = document.activeElement;
  const radios = [
    ...dialog.querySelectorAll<HTMLInputElement>("input[type=radio]:enabled"),
  ];
  // Tab stops only once in a radio group: on the selected or the first one.
  const activeRadio = radios.find((radio) => radio.checked) ?? radios[0];
  const elements = [...dialog.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (element) =>
      !radios.some((radio) => radio === element) || element === activeRadio,
  );
  const first = elements[0];
  const last = elements.at(-1);

  const isAtEdge = event.shiftKey
    ? active === first || active === dialog
    : active === last;
  if (!isAtEdge && first) return;
  event.preventDefault();
  (event.shiftKey ? last : first)?.focus();
}
