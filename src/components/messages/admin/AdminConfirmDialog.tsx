"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { MessageDialog } from "../MessageDialog";
import { SECONDARY_BUTTON_STYLE } from "./admin-styles";

export type AdminConfirmDialogProps = {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** Shown on the confirm button while `isBusy`. */
  busyLabel: string;
  /** "danger" makes the confirm button red, for deletions. */
  tone?: "default" | "danger";
  isBusy: boolean;
  /** Why the last try failed. The dialog stays open to try again. */
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
  /** Shown between the description and the buttons, e.g. a preview. */
  children?: ReactNode;
};

/** Asks before a final action: deleting a message or a broadcast. */
export function AdminConfirmDialog({
  title,
  description,
  confirmLabel,
  busyLabel,
  tone = "default",
  isBusy,
  error,
  onConfirm,
  onCancel,
  children,
}: AdminConfirmDialogProps) {
  return (
    <MessageDialog
      label={title}
      onClose={onCancel}
      isBusy={isBusy}
      hasBackdrop
      className="px-6"
    >
      <h2 className="text-th-h2 text-background-900 text-center">{title}</h2>
      <div className="text-body text-background-900/75 mt-1 text-center">
        {description}
      </div>
      {children && <div className="mt-4">{children}</div>}
      {error && (
        <p
          role="alert"
          className="text-button text-status-error mt-4 text-center"
        >
          {error}
        </p>
      )}
      <div className="mt-5 flex gap-3">
        <Button
          size="md"
          disabled={isBusy}
          onClick={onCancel}
          className={cn(SECONDARY_BUTTON_STYLE, "flex-1 px-3")}
        >
          ยกเลิก
        </Button>
        <Button
          size="md"
          disabled={isBusy}
          onClick={(event) => {
            // Second tap of a double tap on the button that opened this one.
            if (event.detail > 1) return;
            onConfirm();
          }}
          className={cn(
            "flex-1 px-3",
            tone === "danger" && "bg-status-error text-base-white",
          )}
        >
          {isBusy ? busyLabel : confirmLabel}
        </Button>
      </div>
    </MessageDialog>
  );
}
