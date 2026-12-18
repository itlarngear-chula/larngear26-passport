"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

export type AdminButtonVariant =
  | "primary"
  | "secondary"
  | "danger"
  | "danger-outline"
  | "ghost";

export type AdminButtonSize = "sm" | "md";

export interface AdminButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: AdminButtonVariant;
  size?: AdminButtonSize;
  leftIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<AdminButtonVariant, string> = {
  primary:
    "bg-[var(--admin-primary)] text-[var(--admin-primary-ink)] hover:bg-[var(--admin-primary-hover)] border border-transparent",
  secondary:
    "bg-[var(--admin-surface)] text-[var(--admin-ink)] hover:bg-[var(--admin-surface-subtle)] border border-[var(--admin-border-strong)]",
  danger:
    "bg-[var(--admin-danger)] text-[var(--admin-danger-ink)] hover:bg-[var(--admin-danger-hover)] border border-transparent",
  "danger-outline":
    "bg-[var(--admin-surface)] text-[var(--admin-danger)] hover:bg-[var(--admin-danger-soft)] border border-[var(--admin-danger-border)]",
  ghost:
    "bg-transparent text-[var(--admin-ink-secondary)] hover:bg-[var(--admin-surface-hover)] border border-transparent",
};

const SIZE_CLASSES: Record<AdminButtonSize, string> = {
  sm: "h-9 px-3 text-xs rounded-xl gap-1.5",
  md: "h-10 px-4 text-sm rounded-xl gap-2",
};

export function AdminButton({
  variant = "secondary",
  size = "md",
  leftIcon,
  className = "",
  type = "button",
  children,
  ...rest
}: AdminButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--admin-primary)] disabled:cursor-not-allowed disabled:opacity-45 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {leftIcon ? (
        <span className="inline-flex shrink-0 items-center" aria-hidden="true">
          {leftIcon}
        </span>
      ) : null}
      <span>{children}</span>
    </button>
  );
}
