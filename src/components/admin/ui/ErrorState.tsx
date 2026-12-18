"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { AdminButton } from "./AdminButton";

export interface ErrorStateProps {
  title?: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = "โหลดข้อมูลไม่สำเร็จ",
  description = "กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่อีกครั้ง",
  retryLabel = "ลองใหม่",
  onRetry,
  className = "",
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-2xl border border-[var(--admin-danger-border)] bg-[var(--admin-surface)] px-6 py-12 text-center ${className}`}
    >
      <div
        className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--admin-danger-soft)] text-[var(--admin-danger)]"
        aria-hidden="true"
      >
        <AlertCircle className="h-5 w-5" />
      </div>
      <h2 className="mt-3 text-base font-bold text-[var(--admin-ink)]">
        {title}
      </h2>
      <p className="mt-1 max-w-md text-xs text-[var(--admin-ink-muted)]">
        {description}
      </p>
      {onRetry ? (
        <AdminButton
          variant="secondary"
          size="sm"
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          onClick={onRetry}
          className="mt-4"
        >
          {retryLabel}
        </AdminButton>
      ) : null}
    </div>
  );
}
