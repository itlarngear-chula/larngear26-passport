"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  Check,
  Copy,
  KeyRound,
  Plus,
  Shield,
  ShieldCheck,
  X,
} from "lucide-react";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { formatAdminThaiDate } from "@/components/admin/campers/camper-admin-helpers";
import {
  AdminButton,
  AdminDataTable,
  AdminPageHeader,
  ConfirmDialog,
  type AdminTableColumn,
} from "@/components/admin/ui";
import { useDialogFocusTrap } from "@/components/auth/useDialogFocusTrap";
import {
  useAdminCreateAdmin,
  useAdminUpdateAdminRole,
  useAdminUsers,
} from "@/hooks/useAdminUsers";
import { useAuth } from "@/hooks/useAuth";
import { useNotify } from "@/hooks/useNotify";
import type { AdminRole } from "@/lib/auth/types";
import { getAdminMockScenario, getMockAdminActor } from "@/mocks/admin/mock";
import {
  getAdminErrorMessage,
  mapAdminValidationErrors,
  type AdminAccountItem,
} from "@/types/admin";

function generateClientStrongPassword(): string {
  if (typeof crypto === "undefined" || !crypto.getRandomValues) {
    throw new Error("เบราว์เซอร์ไม่รองรับการสุ่มรหัสผ่านแบบปลอดภัย");
  }
  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const core = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `${core}Aa1!`;
}

function CreateAdminDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const notify = useNotify();
  const createMutation = useAdminCreateAdmin();

  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminRole>("staff");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [copiedPw, setCopiedPw] = useState(false);

  useDialogFocusTrap(dialogRef, open);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !createMutation.isPending) {
        event.preventDefault();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, createMutation.isPending, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const trimmedId = studentId.trim();
    const trimmedEmail = email.trim();

    if (!/^[0-9]{1,32}$/.test(trimmedId)) {
      errors.studentId = "รหัสนิสิตต้องเป็นตัวเลข 1–32 หลัก";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = "กรุณากรอกอีเมลให้ถูกต้อง";
    }
    if (
      password.length < 12 ||
      new TextEncoder().encode(password).byteLength > 72
    ) {
      errors.password = "รหัสผ่านต้องยาว 12–72 ตัวอักษร";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    try {
      await createMutation.mutateAsync({
        studentId: trimmedId,
        email: trimmedEmail,
        password,
        role,
      });
      notify.success(`เพิ่มผู้ดูแล ${trimmedId} (${role}) แล้ว`);
      setStudentId("");
      setEmail("");
      setPassword("");
      setRole("staff");
      setFieldErrors({});
      onClose();
    } catch (error) {
      const mapped = mapAdminValidationErrors(error);
      setFieldErrors(mapped.fieldErrors);
      notify.error("เพิ่มผู้ดูแลไม่สำเร็จ", {
        description: mapped.formError ?? getAdminErrorMessage(error),
      });
    }
  };

  const handleGeneratePassword = () => {
    try {
      setPassword(generateClientStrongPassword());
    } catch (error) {
      notify.error(
        error instanceof Error
          ? error.message
          : "ไม่สามารถสุ่มรหัสผ่านได้ กรุณากรอกรหัสผ่านเอง",
      );
      return;
    }
    setCopiedPw(false);
    if (fieldErrors.password) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.password;
        return next;
      });
    }
  };

  const handleCopyPassword = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password);
      setCopiedPw(true);
      window.setTimeout(() => setCopiedPw(false), 1800);
    } catch {
      notify.error("คัดลอกรหัสผ่านไม่สำเร็จ");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--admin-backdrop)] p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !createMutation.isPending) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-md rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-6 text-[var(--admin-ink)] shadow-2xl focus:outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={titleId} className="text-lg font-extrabold">
              เพิ่มผู้ดูแลระบบใหม่
            </h2>
            <p className="mt-1 text-xs text-[var(--admin-ink-muted)]">
              บัญชีจะใช้รหัสนิสิตและรหัสผ่านนี้เข้าสู่ระบบที่ /admin/login
            </p>
          </div>
          <button
            type="button"
            disabled={createMutation.isPending}
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-[var(--admin-ink-muted)] hover:bg-[var(--admin-surface-hover)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <label className="block">
            <span className="block text-xs font-semibold text-[var(--admin-ink)]">
              รหัสนิสิต *
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="เช่น 6630000121"
              className="mt-1.5 h-10 w-full rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 font-mono text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
            />
            {fieldErrors.studentId ? (
              <span className="mt-1 block text-xs text-[var(--admin-danger)]">
                {fieldErrors.studentId}
              </span>
            ) : null}
          </label>

          <label className="block">
            <span className="block text-xs font-semibold text-[var(--admin-ink)]">
              อีเมล *
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="staff@larngear.org"
              className="mt-1.5 h-10 w-full rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
            />
            {fieldErrors.email ? (
              <span className="mt-1 block text-xs text-[var(--admin-danger)]">
                {fieldErrors.email}
              </span>
            ) : null}
          </label>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="new-admin-password"
                className="text-xs font-semibold text-[var(--admin-ink)]"
              >
                รหัสผ่านชั่วคราว (อย่างน้อย 12 ตัวอักษร) *
              </label>
              <button
                type="button"
                onClick={handleGeneratePassword}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--admin-primary)] hover:underline"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>สุ่มรหัสผ่าน</span>
              </button>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="new-admin-password"
                type="text"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="อย่างน้อย 12 ตัวอักษร"
                className="h-10 flex-1 rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 font-mono text-xs text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
              />
              <AdminButton
                variant="secondary"
                size="sm"
                disabled={!password}
                onClick={() => void handleCopyPassword()}
                aria-label="คัดลอกรหัสผ่าน"
              >
                {copiedPw ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </AdminButton>
            </div>
            {fieldErrors.password ? (
              <span className="mt-1 block text-xs text-[var(--admin-danger)]">
                {fieldErrors.password}
              </span>
            ) : null}
          </div>

          <label className="block">
            <span className="block text-xs font-semibold text-[var(--admin-ink)]">
              สิทธิ์การใช้งาน (Role) *
            </span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="mt-1.5 h-10 w-full rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
            >
              <option value="staff">
                staff (ดูข้อมูลและจัดการเนื้อหาทั่วไป)
              </option>
              <option value="super_admin">
                super_admin (จัดการผู้เข้าค่าย บ้าน เผยแพร่ Wrap และดู Audit)
              </option>
            </select>
          </label>

          <div className="flex justify-end gap-2.5 border-t border-[var(--admin-border-subtle)] pt-4">
            <AdminButton
              variant="secondary"
              disabled={createMutation.isPending}
              onClick={onClose}
            >
              ยกเลิก
            </AdminButton>
            <AdminButton
              type="submit"
              variant="primary"
              leftIcon={<Check className="h-4 w-4" />}
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? "กำลังสร้างบัญชี…" : "เพิ่มผู้ดูแล"}
            </AdminButton>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AdminUsersClient() {
  const { user } = useAuth();
  const notify = useNotify();
  const mockScenario = getAdminMockScenario();

  const currentAdminId =
    user?.role === "admin"
      ? user.id
      : mockScenario
        ? getMockAdminActor(mockScenario).id
        : null;

  const adminsQuery = useAdminUsers();
  const updateRoleMutation = useAdminUpdateAdminRole();

  const [createOpen, setCreateOpen] = useState(false);
  const [roleTarget, setRoleTarget] = useState<{
    admin: AdminAccountItem;
    nextRole: AdminRole;
  } | null>(null);

  const admins = adminsQuery.data?.items ?? [];

  const handleConfirmRoleChange = async () => {
    if (!roleTarget) return;
    try {
      await updateRoleMutation.mutateAsync({
        id: roleTarget.admin.id,
        body: { role: roleTarget.nextRole },
      });
      notify.success(
        `เปลี่ยนสิทธิ์ของ ${roleTarget.admin.studentId} เป็น ${roleTarget.nextRole} แล้ว`,
      );
      setRoleTarget(null);
    } catch (error) {
      notify.error("เปลี่ยนสิทธิ์ไม่สำเร็จ", {
        description: getAdminErrorMessage(error),
      });
    }
  };

  const columns: Array<AdminTableColumn<AdminAccountItem>> = [
    {
      key: "studentId",
      header: "รหัสนิสิต",
      render: (row) => (
        <div className="flex items-center gap-2 whitespace-nowrap">
          <span className="font-mono text-xs font-bold text-[var(--admin-ink)]">
            {row.studentId}
          </span>
          {row.id === currentAdminId ? (
            <span className="rounded-full bg-[var(--admin-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--admin-primary)]">
              บัญชีปัจจุบัน
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "role",
      header: "สิทธิ์ (Role)",
      render: (row) => (
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${
            row.role === "super_admin"
              ? "bg-[var(--admin-primary-soft)] text-[var(--admin-primary)]"
              : "bg-[var(--admin-surface-hover)] text-[var(--admin-ink-secondary)]"
          }`}
        >
          {row.role === "super_admin" ? (
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span className="font-mono">{row.role}</span>
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "สร้างเมื่อ",
      render: (row) => (
        <span className="text-xs whitespace-nowrap text-[var(--admin-ink-muted)]">
          {formatAdminThaiDate(row.createdAt)}
        </span>
      ),
    },
  ];

  return (
    <AdminPermissionGate permission="admins.manage">
      <div className="space-y-5">
        <AdminPageHeader
          title="ผู้ดูแลระบบ"
          subtitle={`จัดการบัญชีผู้ดูแลและกำหนดสิทธิ์ staff / super_admin · มีทั้งหมด ${admins.length} บัญชี`}
          actions={
            <AdminButton
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateOpen(true)}
            >
              เพิ่มผู้ดูแล
            </AdminButton>
          }
        />

        <AdminDataTable
          caption="รายชื่อบัญชีผู้ดูแลระบบ"
          columns={columns}
          rows={admins}
          rowKey={(row) => row.id}
          isLoading={adminsQuery.isLoading}
          errorTitle={
            adminsQuery.error ? "โหลดรายชื่อผู้ดูแลไม่สำเร็จ" : undefined
          }
          errorDescription={
            adminsQuery.error
              ? getAdminErrorMessage(adminsQuery.error)
              : undefined
          }
          onRetry={() => void adminsQuery.refetch()}
          emptyTitle="ยังไม่มีบัญชีผู้ดูแลในระบบ"
          emptyDescription="กดปุ่ม เพิ่มผู้ดูแล เพื่อสร้างบัญชีใหม่"
          rowActions={(row) => {
            const isSelf = row.id === currentAdminId;
            const nextRole: AdminRole =
              row.role === "super_admin" ? "staff" : "super_admin";
            return (
              <AdminButton
                variant="secondary"
                size="sm"
                disabled={isSelf}
                onClick={() => setRoleTarget({ admin: row, nextRole })}
              >
                {row.role === "super_admin"
                  ? "ปรับเป็น staff"
                  : "เลื่อนเป็น super_admin"}
              </AdminButton>
            );
          }}
        />

        <CreateAdminDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
        />

        <ConfirmDialog
          open={roleTarget !== null}
          variant={roleTarget?.nextRole === "staff" ? "danger" : "normal"}
          title={
            roleTarget
              ? `เปลี่ยนสิทธิ์ของ ${roleTarget.admin.studentId} เป็น ${roleTarget.nextRole}?`
              : ""
          }
          description={
            roleTarget?.nextRole === "super_admin"
              ? "บัญชีนี้จะสามารถแก้ไขผู้เข้าค่าย ย้ายบ้าน นำเข้า CSV จัดการบ้าน เผยแพร่ LG Wrap และจัดการผู้ดูแลได้"
              : "บัญชีนี้จะถูกจำกัดสิทธิ์เหลือเฉพาะระดับ staff และไม่สามารถดู Audit Log หรือจัดการผู้ดูแลได้"
          }
          confirmLabel="ยืนยันเปลี่ยนสิทธิ์"
          isPending={updateRoleMutation.isPending}
          onClose={() => setRoleTarget(null)}
          onConfirm={handleConfirmRoleChange}
        />
      </div>
    </AdminPermissionGate>
  );
}
