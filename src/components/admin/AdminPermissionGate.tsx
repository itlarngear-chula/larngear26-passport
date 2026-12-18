"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, Lock } from "lucide-react";
import { hasAdminRolePermission } from "@/config/admin-nav";
import type { AdminPermission } from "@/config/admin-permissions";
import { useAuth } from "@/hooks/useAuth";
import { getAdminMockScenario, getMockAdminActor } from "@/mocks/admin/mock";

export interface AdminPermissionGateProps {
  permission: AdminPermission;
  children: ReactNode;
  /** Optional custom fallback when permission is denied. */
  fallback?: ReactNode;
}

/**
 * UX-level permission gate for Admin pages (real enforcement lives in API & RLS).
 * Displays the G11 "no permission" screen when an Admin lacks the required permission.
 */
export function AdminPermissionGate({
  permission,
  children,
  fallback,
}: AdminPermissionGateProps) {
  const pathname = usePathname();
  const { user, status } = useAuth();
  const mockScenario = getAdminMockScenario();

  if (status === "loading" && !mockScenario) {
    return (
      <div
        role="status"
        aria-label="กำลังตรวจสอบสิทธิ์การเข้าถึง"
        className="space-y-4 py-6"
      >
        <div className="h-8 w-56 animate-pulse rounded-xl bg-[var(--admin-skeleton)]" />
        <div className="h-48 w-full animate-pulse rounded-2xl bg-[var(--admin-skeleton)]" />
      </div>
    );
  }

  const adminRole =
    user?.role === "admin"
      ? user.adminRole
      : mockScenario
        ? getMockAdminActor(mockScenario).adminRole
        : null;

  if (hasAdminRolePermission(adminRole, permission)) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  return (
    <section
      role="alert"
      aria-labelledby="admin-no-permission-title"
      className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-12 text-center"
    >
      <div
        className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-[var(--admin-primary)] bg-[var(--admin-primary-soft)] text-[var(--admin-primary)]"
        aria-hidden="true"
      >
        <Lock className="h-7 w-7" />
      </div>

      <h1
        id="admin-no-permission-title"
        className="mt-5 text-xl font-extrabold text-[var(--admin-ink)]"
      >
        หน้านี้เปิดได้เฉพาะ super_admin
      </h1>

      <p className="mt-2 max-w-md text-sm text-[var(--admin-ink-muted)]">
        {adminRole ? (
          <>
            บัญชีของพี่เป็น{" "}
            <span className="font-mono font-semibold text-[var(--admin-ink)]">
              {adminRole}
            </span>{" "}
            เลยเปิด{" "}
            <code className="rounded bg-[var(--admin-surface-hover)] px-1.5 py-0.5 font-mono text-xs text-[var(--admin-ink)]">
              {pathname}
            </code>{" "}
            ไม่ได้ ถ้าต้องใช้จริง ติดต่อพี่ฝ่าย IT
          </>
        ) : (
          "บัญชีนี้ไม่มีสิทธิ์เข้าถึงหน้าผู้ดูแล กรุณาเข้าสู่ระบบด้วยบัญชีผู้ดูแลที่มีสิทธิ์"
        )}
      </p>

      <Link
        href="/admin"
        className="mt-6 inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--admin-primary)] px-5 text-sm font-semibold text-[var(--admin-primary-ink)] transition hover:bg-[var(--admin-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--admin-primary)]"
      >
        <LayoutGrid className="h-4 w-4" aria-hidden="true" />
        <span>กลับหน้าภาพรวม</span>
      </Link>
    </section>
  );
}
