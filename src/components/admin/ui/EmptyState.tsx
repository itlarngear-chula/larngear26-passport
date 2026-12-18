"use client";

import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { AdminButton } from "./AdminButton";

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-6 py-12 text-center ${className}`}
    >
      <div
        className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--admin-surface-subtle)] text-[var(--admin-ink-muted)]"
        aria-hidden="true"
      >
        {icon ?? <Search className="h-5 w-5" />}
      </div>
      <h2 className="mt-3 text-base font-bold text-[var(--admin-ink)]">
        {title}
      </h2>
      {description ? (
        <p className="mt-1 max-w-md text-xs text-[var(--admin-ink-muted)]">
          {description}
        </p>
      ) : null}
      {actionLabel && onAction ? (
        <AdminButton
          variant="secondary"
          size="sm"
          onClick={onAction}
          className="mt-4"
        >
          {actionLabel}
        </AdminButton>
      ) : null}
    </div>
  );
}
