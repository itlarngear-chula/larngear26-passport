"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Check, Lock, X } from "lucide-react";
import { useDialogFocusTrap } from "@/components/auth/useDialogFocusTrap";
import { AdminButton } from "./AdminButton";
import {
  isTypedConfirmationMatch,
  validateDialogReason,
} from "./admin-ui-helpers";

export interface ConfirmDialogConsequence {
  kind: "negative" | "positive";
  text: string;
}

export interface ConfirmDialogReasonField {
  label: string;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  helperText?: string;
}

export interface ConfirmDialogProps {
  open: boolean;
  variant?: "normal" | "danger";
  title: string;
  description?: string;
  icon?: ReactNode;
  consequences?: ReadonlyArray<ConfirmDialogConsequence>;
  reasonField?: ConfirmDialogReasonField;
  /** When set, the confirm button stays disabled until the user types this exact text. */
  requireTypedText?: string;
  typedConfirmationLabel?: string;
  caseInsensitiveTypedMatch?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmIcon?: ReactNode;
  isPending?: boolean;
  onClose: () => void;
  onConfirm: (payload: { reason: string }) => void | Promise<void>;
}

function ConfirmDialogInner({
  variant = "normal",
  title,
  description,
  icon,
  consequences,
  reasonField,
  requireTypedText,
  typedConfirmationLabel,
  caseInsensitiveTypedMatch = false,
  confirmLabel = "ยืนยัน",
  cancelLabel = "ยกเลิก",
  confirmIcon,
  isPending = false,
  onClose,
  onConfirm,
}: Omit<ConfirmDialogProps, "open">) {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  const [typedText, setTypedText] = useState("");
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | null>(null);

  useDialogFocusTrap(dialogRef, true);

  // Per UXUI-01: dangerous dialogs focus Cancel first to prevent accidental Enter confirmation
  useEffect(() => {
    if (variant === "danger") {
      cancelBtnRef.current?.focus();
    }
  }, [variant]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isPending, onClose]);

  const typedMatches = isTypedConfirmationMatch(
    typedText,
    requireTypedText,
    caseInsensitiveTypedMatch,
  );
  const reasonValidation = reasonField
    ? validateDialogReason(reason, {
        required: reasonField.required,
        maxLength: reasonField.maxLength,
      })
    : null;

  const canConfirm = !isPending && typedMatches && reasonValidation === null;

  const handleConfirmClick = () => {
    if (reasonField) {
      const err = validateDialogReason(reason, {
        required: reasonField.required,
        maxLength: reasonField.maxLength,
      });
      if (err) {
        setReasonError(err);
        return;
      }
    }
    if (!typedMatches || isPending) return;
    void onConfirm({ reason: reason.trim() });
  };

  const hasDescription = Boolean(description) || Boolean(consequences?.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--admin-backdrop)] p-4 backdrop-blur-[1px] print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={hasDescription ? descId : undefined}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6 text-[var(--admin-ink)] shadow-2xl focus:outline-none"
      >
        {variant === "danger" ? (
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]">
            {icon ?? <Lock className="h-5 w-5" aria-hidden="true" />}
          </span>
        ) : icon ? (
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--admin-primary-soft)] text-[var(--admin-primary)]">
            {icon}
          </span>
        ) : null}

        <h2
          id={titleId}
          className={`${variant === "danger" || icon ? "mt-4" : ""} text-lg font-extrabold text-[var(--admin-ink)]`}
        >
          {title}
        </h2>

        {hasDescription ? (
          <div id={descId} className="mt-2 space-y-3">
            {description ? (
              <p className="text-sm text-[var(--admin-ink-secondary)]">
                {description}
              </p>
            ) : null}

            {consequences && consequences.length > 0 ? (
              <ul className="space-y-2 text-sm text-[var(--admin-ink-secondary)]">
                {consequences.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    {item.kind === "negative" ? (
                      <X
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--admin-danger)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Check
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--admin-success)]"
                        aria-hidden="true"
                      />
                    )}
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {reasonField ? (
          <label className="mt-4 flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--admin-ink)]">
              {reasonField.label}
              {reasonField.required ? (
                <span className="ml-0.5 text-[var(--admin-danger)]">*</span>
              ) : null}
              {reasonField.helperText ? (
                <span className="ml-1 font-normal text-[var(--admin-ink-muted)]">
                  {reasonField.helperText}
                </span>
              ) : null}
            </span>
            <textarea
              rows={3}
              value={reason}
              maxLength={reasonField.maxLength ?? 500}
              onChange={(e) => {
                setReason(e.target.value);
                if (reasonError) setReasonError(null);
              }}
              placeholder={reasonField.placeholder}
              className="w-full rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 py-2.5 text-sm text-[var(--admin-ink)] placeholder:text-[var(--admin-ink-faint)] focus:border-[var(--admin-primary)] focus:outline-none"
            />
            {reasonError ? (
              <span className="text-xs text-[var(--admin-danger)]">
                {reasonError}
              </span>
            ) : null}
          </label>
        ) : null}

        {requireTypedText ? (
          <label className="mt-4 flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-[var(--admin-ink)]">
              {typedConfirmationLabel ?? (
                <>
                  พิมพ์{" "}
                  <strong className="font-mono text-[var(--admin-ink)]">
                    {requireTypedText}
                  </strong>{" "}
                  เพื่อยืนยัน
                </>
              )}
            </span>
            <input
              type="text"
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder={requireTypedText}
              autoComplete="off"
              className="h-10 w-full rounded-xl border border-[var(--admin-primary)] bg-[var(--admin-surface)] px-3.5 font-mono text-sm font-medium text-[var(--admin-ink)] placeholder:text-[var(--admin-ink-faint)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--admin-focus-ring)]"
            />
          </label>
        ) : null}

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            ref={cancelBtnRef}
            type="button"
            disabled={isPending}
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-4 text-sm font-semibold text-[var(--admin-ink)] transition hover:bg-[var(--admin-surface-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--admin-primary)] disabled:opacity-45"
          >
            {cancelLabel}
          </button>

          <AdminButton
            variant={variant === "danger" ? "danger" : "primary"}
            leftIcon={confirmIcon}
            disabled={!canConfirm}
            onClick={handleConfirmClick}
          >
            {isPending ? "กำลังดำเนินการ…" : confirmLabel}
          </AdminButton>
        </div>
      </div>
    </div>
  );
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  if (!props.open) return null;
  const { open: _open, ...rest } = props;
  void _open;
  return <ConfirmDialogInner {...rest} />;
}
