"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDialogFocusTrap } from "@/components/auth/useDialogFocusTrap";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { SECONDARY_BUTTON_STYLE } from "./admin-faq-styles";

export type AdminFaqDialogProps = {
  title: string;
  onClose: () => void;
  /** Omit to leave only the close button. */
  onSubmit?: () => void;
  submitLabel?: string;
  tone?: "default" | "danger";
  isSubmitDisabled?: boolean;
  /** While saving: every button is off and the dialog can't be closed. */
  isBusy?: boolean;
  /** Closing asks first, and so does leaving the page. */
  isDirty?: boolean;
  /** Why the last try failed. The dialog stays open to try again. */
  error?: string | null;
  isWide?: boolean;
  children: ReactNode;
};

/**
 * The modal behind every form and confirmation in the panel. It is rendered
 * in <body>, so no dashboard container can clip it, and below the "session
 * expired" modal. A click outside does not close it, so typed text is safe.
 */
export function AdminFaqDialog({
  title,
  onClose,
  onSubmit,
  submitLabel = "บันทึก",
  tone = "default",
  isSubmitDisabled = false,
  isBusy = false,
  isDirty = false,
  error,
  isWide = false,
  children,
}: AdminFaqDialogProps) {
  const dialogRef = useRef<HTMLFormElement>(null);
  const titleId = useId();
  const [isConfirmingDiscard, setConfirmingDiscard] = useState(false);
  useDialogFocusTrap(dialogRef, true);

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  function requestClose() {
    if (isBusy) return;
    if (isDirty) setConfirmingDiscard(true);
    else onClose();
  }

  // On the document, so Escape works even if focus has left the dialog.
  // Subscribed again on each render to see the current state.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (isConfirmingDiscard) setConfirmingDiscard(false);
      else requestClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  // Fields are disabled while saving, which drops their focus. Bring it back
  // when a save fails, unless something else (a newer modal) has taken it.
  useEffect(() => {
    if (isBusy || document.activeElement !== document.body) return;
    const dialog = dialogRef.current;
    const invalid = dialog?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (invalid ?? dialog)?.focus();
  }, [isBusy]);

  return createPortal(
    <div className="bg-background-900/60 fixed inset-0 z-40 flex items-center justify-center p-3">
      <form
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!onSubmit || isBusy || isSubmitDisabled || isConfirmingDiscard)
            return;
          onSubmit();
          // If the form found mistakes, go to the first one.
          requestAnimationFrame(() =>
            dialogRef.current
              ?.querySelector<HTMLElement>('[aria-invalid="true"]')
              ?.focus(),
          );
        }}
        className={cn(
          "bg-base-white text-background-900 @container flex max-h-full w-full flex-col rounded-3xl shadow-xl outline-none",
          isWide ? "max-w-4xl" : "max-w-md",
        )}
      >
        <h2 id={titleId} className="text-th-h2 px-5 pt-5 wrap-anywhere">
          {title}
        </h2>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>

        <div className="border-plain-sky flex flex-col gap-3 border-t px-5 py-4">
          {isConfirmingDiscard ? (
            <>
              <p role="alert" className="text-button">
                มีการแก้ไขที่ยังไม่ได้บันทึก ต้องการทิ้งการแก้ไขใช่ไหม
              </p>
              <div className="flex justify-end gap-3">
                <Button
                  autoFocus
                  size="sm"
                  onClick={() => setConfirmingDiscard(false)}
                  className={SECONDARY_BUTTON_STYLE}
                >
                  แก้ไขต่อ
                </Button>
                <Button
                  size="sm"
                  onClick={onClose}
                  className="bg-status-error text-base-black"
                >
                  ทิ้งการแก้ไข
                </Button>
              </div>
            </>
          ) : (
            <>
              {error && (
                <p role="alert" className="text-button text-status-error">
                  {error}
                </p>
              )}
              <div className="flex justify-end gap-3">
                <Button
                  size="sm"
                  disabled={isBusy}
                  onClick={requestClose}
                  className={SECONDARY_BUTTON_STYLE}
                >
                  {onSubmit ? "ยกเลิก" : "ปิด"}
                </Button>
                {onSubmit && (
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isBusy || isSubmitDisabled}
                    className={cn(
                      tone === "danger" && "bg-status-error text-base-black",
                    )}
                  >
                    {isBusy ? "กำลังดำเนินการ…" : submitLabel}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </form>
    </div>,
    document.body,
  );
}
