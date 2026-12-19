"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Lock, RefreshCw, Unlock, User, X } from "lucide-react";
import {
  AdminButton,
  ConfirmDialog,
  UnsavedChangesGuard,
} from "@/components/admin/ui";
import { useDialogFocusTrap } from "@/components/auth/useDialogFocusTrap";
import {
  useAdminDeactivateCamper,
  useAdminReactivateCamper,
  useAdminResetOnboarding,
  useAdminUpdateCamper,
} from "@/hooks/useAdminCampers";
import { useNotify } from "@/hooks/useNotify";
import {
  getAdminErrorMessage,
  mapAdminValidationErrors,
  type AdminCamper,
  type AdminHouse,
} from "@/types/admin";
import {
  buildCamperPatchPayload,
  camperToDraft,
  countCamperDraftChanges,
  formatAdminThaiDate,
  validateCamperDraft,
  type CamperEditDraft,
} from "./camper-admin-helpers";

export interface CamperDetailDrawerProps {
  camper: AdminCamper | null;
  houses: ReadonlyArray<AdminHouse>;
  canEdit: boolean;
  canReassignHouse: boolean;
  canDeactivate: boolean;
  canResetOnboarding: boolean;
  onClose: () => void;
}

function CamperDetailDrawerInner({
  camper,
  houses,
  canEdit,
  canReassignHouse,
  canDeactivate,
  canResetOnboarding,
  onClose,
}: Omit<CamperDetailDrawerProps, "camper"> & { camper: AdminCamper }) {
  const notify = useNotify();
  const drawerRef = useRef<HTMLDivElement | null>(null);

  const updateMutation = useAdminUpdateCamper();
  const deactivateMutation = useAdminDeactivateCamper();
  const reactivateMutation = useAdminReactivateCamper();
  const resetOnboardingMutation = useAdminResetOnboarding();

  const [draft, setDraft] = useState<CamperEditDraft>(() =>
    camperToDraft(camper),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [leaveGuardOpen, setLeaveGuardOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [reactivateOpen, setReactivateOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const anyDialogOpen =
    leaveGuardOpen || deactivateOpen || reactivateOpen || resetOpen;
  useDialogFocusTrap(drawerRef, !anyDialogOpen);

  const dirtyCount = canEdit
    ? countCamperDraftChanges(camper, draft, canReassignHouse)
    : 0;
  const isDirty = dirtyCount > 0;

  const requestClose = () => {
    if (isDirty) {
      setLeaveGuardOpen(true);
      return;
    }
    onClose();
  };

  useEffect(() => {
    if (anyDialogOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (isDirty) {
          setLeaveGuardOpen(true);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [anyDialogOpen, isDirty, onClose]);

  const houseName =
    houses.find((h) => h.id === camper.houseId)?.name ?? "ยังไม่ระบุบ้าน";
  const displayLabel = camper.displayName || camper.nickname || camper.lgId;
  const isDeactivated = camper.deactivatedAt !== null;

  const handleSave = async () => {
    if (!canEdit || !isDirty) return;
    const localErrors = validateCamperDraft(draft);
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }
    const payload = buildCamperPatchPayload(camper, draft, canReassignHouse);
    try {
      const res = await updateMutation.mutateAsync({
        id: camper.id,
        body: payload,
      });
      setDraft(camperToDraft(res.camper));
      setFieldErrors({});
      notify.success(`บันทึกข้อมูล${displayLabel}แล้ว`);
    } catch (error) {
      const mapped = mapAdminValidationErrors(error);
      setFieldErrors(mapped.fieldErrors);
      notify.error("บันทึกข้อมูลไม่สำเร็จ", {
        description: mapped.formError ?? getAdminErrorMessage(error),
      });
    }
  };

  const handleDeactivate = async ({ reason }: { reason: string }) => {
    try {
      await deactivateMutation.mutateAsync({ id: camper.id, body: { reason } });
      setDeactivateOpen(false);
      notify.success(`ปิดบัญชี${displayLabel}แล้ว`);
      onClose();
    } catch (error) {
      notify.error("ปิดบัญชีไม่สำเร็จ", {
        description: getAdminErrorMessage(error),
      });
    }
  };

  const handleReactivate = async () => {
    try {
      await reactivateMutation.mutateAsync(camper.id);
      setReactivateOpen(false);
      notify.success(`เปิดบัญชีคืนให้${displayLabel}แล้ว`);
      onClose();
    } catch (error) {
      notify.error("เปิดบัญชีคืนไม่สำเร็จ", {
        description: getAdminErrorMessage(error),
      });
    }
  };

  const handleResetOnboarding = async () => {
    try {
      await resetOnboardingMutation.mutateAsync(camper.id);
      setResetOpen(false);
      notify.success(`รีเซ็ต onboarding ของ${displayLabel}แล้ว`);
    } catch (error) {
      notify.error("รีเซ็ต onboarding ไม่สำเร็จ", {
        description: getAdminErrorMessage(error),
      });
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex justify-end bg-[var(--admin-backdrop)] backdrop-blur-[1px] print:hidden"
        role="dialog"
        aria-modal="true"
        aria-label={`ข้อมูลผู้เข้าค่าย ${displayLabel}`}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            requestClose();
          }
        }}
      >
        <aside
          ref={drawerRef}
          tabIndex={-1}
          className="flex h-full w-full max-w-lg flex-col bg-[var(--admin-surface)] text-[var(--admin-ink)] shadow-2xl focus:outline-none"
        >
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[var(--admin-border-subtle)] px-6 py-5">
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--admin-primary-soft)] text-[var(--admin-primary)]"
              >
                <User className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-extrabold text-[var(--admin-ink)]">
                  {displayLabel}
                </h2>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--admin-ink-muted)]">
                  <span className="font-mono font-semibold text-[var(--admin-ink)]">
                    {camper.lgId}
                  </span>
                  <span>·</span>
                  <span>{houseName}</span>
                  <span>·</span>
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      isDeactivated
                        ? "bg-[var(--admin-surface-hover)] text-[var(--admin-ink-muted)]"
                        : "bg-[var(--admin-success-soft)] text-[var(--admin-success)]"
                    }`}
                  >
                    {isDeactivated ? "ปิดบัญชี" : "ใช้งาน"}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={requestClose}
              aria-label="ปิดหน้าต่างรายละเอียด"
              className="rounded-lg p-1.5 text-[var(--admin-ink-muted)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-ink)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {/* LG ID + Display Name */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-semibold text-[var(--admin-ink)]">
                  LG ID
                </span>
                <div className="mt-1.5 flex h-10 items-center justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-3.5 font-mono text-sm font-semibold text-[var(--admin-ink-muted)]">
                  <span>{camper.lgId}</span>
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
                <p className="mt-1 text-[11px] text-[var(--admin-ink-faint)]">
                  แก้ไม่ได้ ถ้าผิดให้ปิดบัญชีแล้วนำเข้าใหม่
                </p>
              </div>

              <label className="block">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--admin-ink)]">
                  <span>ชื่อที่แสดง</span>
                  {canEdit &&
                  (draft.displayName.trim() || null) !==
                    (camper.displayName ?? null) ? (
                    <span className="text-[11px] font-medium text-[var(--admin-primary)]">
                      แก้ไขแล้ว
                    </span>
                  ) : null}
                </span>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.displayName}
                  onChange={(e) => {
                    setDraft((prev) => ({
                      ...prev,
                      displayName: e.target.value,
                    }));
                    if (fieldErrors.displayName) {
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.displayName;
                        return next;
                      });
                    }
                  }}
                  placeholder="เช่น น้องมิว"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none disabled:bg-[var(--admin-surface-subtle)] disabled:text-[var(--admin-ink-muted)]"
                />
                {fieldErrors.displayName ? (
                  <span className="mt-1 block text-xs text-[var(--admin-danger)]">
                    {fieldErrors.displayName}
                  </span>
                ) : null}
              </label>
            </div>

            {/* First name / Last name (read-only per BE contract) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="block text-xs font-semibold text-[var(--admin-ink)]">
                  ชื่อจริง
                </span>
                <div className="mt-1.5 flex h-10 items-center rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-3.5 text-sm text-[var(--admin-ink-secondary)]">
                  {camper.firstName || "-"}
                </div>
              </div>
              <div>
                <span className="block text-xs font-semibold text-[var(--admin-ink)]">
                  นามสกุล
                </span>
                <div className="mt-1.5 flex h-10 items-center rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-3.5 text-sm text-[var(--admin-ink-secondary)]">
                  {camper.lastName || "-"}
                </div>
              </div>
            </div>

            {/* Nickname + Department */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="block text-xs font-semibold text-[var(--admin-ink)]">
                  ชื่อเล่น
                </span>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.nickname}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, nickname: e.target.value }))
                  }
                  placeholder="-"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none disabled:bg-[var(--admin-surface-subtle)] disabled:text-[var(--admin-ink-muted)]"
                />
              </label>

              <label className="block">
                <span className="block text-xs font-semibold text-[var(--admin-ink)]">
                  ภาควิชาที่สนใจ
                </span>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={draft.department}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      department: e.target.value,
                    }))
                  }
                  placeholder="-"
                  className="mt-1.5 h-10 w-full rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none disabled:bg-[var(--admin-surface-subtle)] disabled:text-[var(--admin-ink-muted)]"
                />
              </label>
            </div>

            {/* House Select */}
            <label className="block">
              <span className="block text-xs font-semibold text-[var(--admin-ink)]">
                บ้าน
              </span>
              <select
                disabled={!canEdit || !canReassignHouse}
                value={draft.houseId}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, houseId: e.target.value }))
                }
                className="mt-1.5 h-10 w-full rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none disabled:bg-[var(--admin-surface-subtle)] disabled:text-[var(--admin-ink-muted)]"
              >
                <option value="">ยังไม่ระบุบ้าน</option>
                {houses.map((house) => (
                  <option key={house.id} value={house.id}>
                    {house.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-[var(--admin-ink-faint)]">
                ย้ายบ้านได้เฉพาะ super_admin และจะถูกบันทึกใน Audit log ทุกครั้ง
              </p>
            </label>

            {/* Account Metadata Summary */}
            <div className="space-y-2 rounded-2xl border border-[var(--admin-border-subtle)] bg-[var(--admin-surface-subtle)] p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[var(--admin-ink-muted)]">Onboarding</span>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-semibold ${
                    camper.onboardingCompletedAt
                      ? "bg-[var(--admin-success-soft)] text-[var(--admin-success)]"
                      : "bg-[var(--admin-warning-soft)] text-[var(--admin-warning)]"
                  }`}
                >
                  {camper.onboardingCompletedAt ? "เสร็จแล้ว" : "ยังไม่เสร็จ"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--admin-ink-muted)]">สร้างบัญชี</span>
                <span className="font-medium text-[var(--admin-ink)]">
                  {formatAdminThaiDate(camper.createdAt)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--admin-ink-muted)]">แก้ไขล่าสุด</span>
                <span className="font-medium text-[var(--admin-ink)]">
                  {formatAdminThaiDate(camper.updatedAt)}
                </span>
              </div>
            </div>

            {/* Danger Zone (super_admin only) */}
            {canResetOnboarding || canDeactivate ? (
              <div className="space-y-3 rounded-2xl border border-[var(--admin-danger-border)] bg-[var(--admin-danger-soft)] p-4">
                <p className="text-xs font-bold text-[var(--admin-danger)]">
                  โซนอันตราย
                </p>

                {canResetOnboarding ? (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-[var(--admin-ink-secondary)]">
                      ให้น้องเริ่มตั้งค่าครั้งแรกใหม่
                    </p>
                    <AdminButton
                      variant="danger-outline"
                      size="sm"
                      leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                      disabled={!camper.onboardingCompletedAt}
                      onClick={() => setResetOpen(true)}
                    >
                      รีเซ็ต onboarding
                    </AdminButton>
                  </div>
                ) : null}

                {canDeactivate ? (
                  <div className="flex items-center justify-between gap-3 border-t border-[var(--admin-danger-border)] pt-3">
                    <p className="text-xs text-[var(--admin-ink-secondary)]">
                      {isDeactivated
                        ? "เปิดบัญชีคืนให้น้องกลับมาเข้าสู่ระบบได้"
                        : "เข้าระบบไม่ได้ ข้อมูลเดิมยังอยู่"}
                    </p>
                    {isDeactivated ? (
                      <AdminButton
                        variant="secondary"
                        size="sm"
                        leftIcon={<Unlock className="h-3.5 w-3.5" />}
                        onClick={() => setReactivateOpen(true)}
                      >
                        เปิดบัญชีคืน
                      </AdminButton>
                    ) : (
                      <AdminButton
                        variant="danger-outline"
                        size="sm"
                        leftIcon={<Lock className="h-3.5 w-3.5" />}
                        onClick={() => setDeactivateOpen(true)}
                      >
                        ปิดบัญชี
                      </AdminButton>
                    )}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Drawer Footer */}
          {canEdit ? (
            <div
              className={`flex items-center justify-between gap-3 border-t px-6 py-4 ${
                isDirty
                  ? "border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)]"
                  : "border-[var(--admin-border-subtle)] bg-[var(--admin-surface)]"
              }`}
            >
              <p className="text-xs font-semibold text-[var(--admin-warning)]">
                {isDirty ? `แก้ไข ${dirtyCount} ช่อง ยังไม่ได้บันทึก` : ""}
              </p>
              <div className="flex items-center gap-2">
                <AdminButton variant="secondary" onClick={requestClose}>
                  ยกเลิก
                </AdminButton>
                <AdminButton
                  variant="primary"
                  leftIcon={<Check className="h-4 w-4" />}
                  disabled={!isDirty || updateMutation.isPending}
                  onClick={() => void handleSave()}
                >
                  {updateMutation.isPending ? "กำลังบันทึก…" : "บันทึก"}
                </AdminButton>
              </div>
            </div>
          ) : null}
        </aside>
      </div>

      {/* Confirm Dialogs */}
      <ConfirmDialog
        open={deactivateOpen}
        variant="danger"
        title={`ปิดบัญชี${displayLabel} (${camper.lgId})?`}
        consequences={[
          {
            kind: "negative",
            text: "เข้าระบบไม่ได้ และถูกออกจากระบบทุกเครื่องทันที",
          },
          {
            kind: "negative",
            text: "ไม่แสดงในรายชื่อสมาชิกบ้าน และค้นหาเป็นผู้รับจดหมายไม่ได้",
          },
          { kind: "positive", text: "ข้อความและจดหมายที่เคยส่งยังอยู่ครบ" },
          { kind: "positive", text: "เปิดบัญชีคืนได้ทุกเมื่อจากหน้านี้" },
        ]}
        reasonField={{
          label: "เหตุผล",
          helperText: "(เก็บใน Audit log)",
          placeholder: "ผู้ปกครองแจ้งถอนตัวจากค่าย",
          required: true,
        }}
        requireTypedText={camper.lgId}
        confirmLabel="ปิดบัญชี"
        confirmIcon={<Lock className="h-4 w-4" />}
        isPending={deactivateMutation.isPending}
        onClose={() => setDeactivateOpen(false)}
        onConfirm={handleDeactivate}
      />

      <ConfirmDialog
        open={reactivateOpen}
        variant="normal"
        title={`เปิดบัญชีคืนให้${displayLabel} (${camper.lgId})?`}
        description="น้องจะสามารถเข้าสู่ระบบใหม่และแสดงในรายชื่อสมาชิกบ้านได้ทันที"
        confirmLabel="เปิดบัญชีคืน"
        confirmIcon={<Unlock className="h-4 w-4" />}
        isPending={reactivateMutation.isPending}
        onClose={() => setReactivateOpen(false)}
        onConfirm={handleReactivate}
      />

      <ConfirmDialog
        open={resetOpen}
        variant="danger"
        title={`รีเซ็ต onboarding ของ${displayLabel}?`}
        consequences={[
          {
            kind: "negative",
            text: "น้องจะต้องทำขั้นตอนตั้งค่าครั้งแรกใหม่อีกครั้งเมื่อเปิดแอป",
          },
          {
            kind: "positive",
            text: "บ้าน ข้อมูลโปรไฟล์ ข้อความ และเหรียญตราที่เก็บไว้ไม่หาย",
          },
        ]}
        confirmLabel="รีเซ็ต onboarding"
        confirmIcon={<RefreshCw className="h-4 w-4" />}
        isPending={resetOnboardingMutation.isPending}
        onClose={() => setResetOpen(false)}
        onConfirm={handleResetOnboarding}
      />

      <UnsavedChangesGuard
        dirty={isDirty}
        dirtyCount={dirtyCount}
        open={leaveGuardOpen}
        onStay={() => setLeaveGuardOpen(false)}
        onDiscard={() => {
          setLeaveGuardOpen(false);
          onClose();
        }}
      />
    </>
  );
}

export function CamperDetailDrawer(props: CamperDetailDrawerProps) {
  if (!props.camper) return null;
  return (
    <CamperDetailDrawerInner
      key={props.camper.id}
      {...props}
      camper={props.camper}
    />
  );
}
