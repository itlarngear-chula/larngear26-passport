/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Flag, Info, Lock, Users } from "lucide-react";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import {
  AdminButton,
  AdminDataTable,
  AdminPageHeader,
  ErrorState,
  UnsavedChangesGuard,
  type AdminTableColumn,
} from "@/components/admin/ui";
import { hasAdminRolePermission } from "@/config/admin-nav";
import { useAdminHouse, useAdminUpdateHouse } from "@/hooks/useAdminHouses";
import { useAuth } from "@/hooks/useAuth";
import { useNotify } from "@/hooks/useNotify";
import { getAdminMockScenario, getMockAdminActor } from "@/mocks/admin/mock";
import {
  getAdminErrorMessage,
  mapAdminValidationErrors,
  type AdminHouse,
  type AdminHouseMember,
} from "@/types/admin";
import {
  buildHousePatchPayload,
  countHouseDraftChanges,
  HOUSE_IMAGE_CATALOG,
  houseToDraft,
  MAX_HOUSE_DESCRIPTION,
  MAX_HOUSE_MOTTO,
  validateHouseDraft,
  type HouseEditDraft,
} from "./house-admin-helpers";

const MEMBERS_PAGE_LIMIT = 25;

function MascotTile({
  path,
  label,
  selected,
  disabled,
  onSelect,
}: {
  path: string;
  label: string;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={label}
      className={`relative flex h-16 items-center justify-center rounded-xl border-2 p-2 transition focus-visible:outline-2 focus-visible:outline-[var(--admin-primary)] disabled:cursor-not-allowed disabled:opacity-60 ${
        selected
          ? "border-[var(--admin-primary)] bg-[var(--admin-primary-soft)]"
          : "border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] hover:border-[var(--admin-border-strong)]"
      }`}
    >
      {!failed ? (
        <img
          src={path}
          alt={label}
          onError={() => setFailed(true)}
          className="h-11 w-11 object-contain"
        />
      ) : (
        <span className="text-[11px] font-semibold text-[var(--admin-ink-muted)]">
          {label}
        </span>
      )}

      {selected ? (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--admin-primary)] text-[var(--admin-primary-ink)] shadow-sm"
        >
          <Check className="h-3 w-3" />
        </span>
      ) : null}
    </button>
  );
}

function HouseMobilePreview({
  house,
  draft,
}: {
  house: AdminHouse;
  draft: HouseEditDraft;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const previewSrc = draft.imageReference || house.imageReference || "";

  return (
    <div className="flex flex-col items-center">
      <p className="mb-2.5 text-xs font-semibold text-[var(--admin-ink-muted)]">
        ตัวอย่างหน้าบ้านที่น้องเห็น
      </p>

      <div className="w-full max-w-[276px] overflow-hidden rounded-[2rem] border-[6px] border-[var(--admin-ink)] bg-[var(--admin-sidebar-bg)] text-[var(--admin-sidebar-ink)] shadow-xl">
        {/* Top Banner */}
        <div
          className="flex h-36 items-end justify-center px-4 pt-4"
          style={{
            backgroundColor: house.color || "var(--admin-primary-soft)",
          }}
        >
          {previewSrc && !imgFailed ? (
            <img
              key={previewSrc}
              src={previewSrc}
              alt=""
              aria-hidden="true"
              onError={() => setImgFailed(true)}
              className="h-28 w-28 object-contain drop-shadow-md"
            />
          ) : (
            <span
              aria-hidden="true"
              className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--admin-surface)] text-[var(--admin-ink)] opacity-85"
            >
              <Flag className="h-7 w-7" />
            </span>
          )}
        </div>

        {/* Dark Navy House Info Preview */}
        <div className="px-5 py-6 text-center">
          <p className="text-[11px] font-medium text-[var(--admin-sidebar-muted)]">
            บ้านของน้อง
          </p>
          <p className="mt-1 text-xl font-extrabold text-[var(--admin-sidebar-ink)]">
            {house.name}
          </p>
          <p className="mt-2 text-xs font-semibold italic text-[var(--admin-sidebar-accent)]">
            {draft.motto.trim()
              ? `“${draft.motto.trim()}”`
              : "“ยังไม่ได้ตั้งคำขวัญ”"}
          </p>
          <p className="mt-2.5 text-xs leading-relaxed text-[var(--admin-sidebar-muted)]">
            {draft.description.trim() || "ยังไม่ได้เพิ่มคำอธิบายบ้าน"}
          </p>

          <div className="mt-5 flex items-center justify-center gap-1.5">
            {Array.from({ length: Math.min(5, Math.max(1, house.memberCount)) }).map(
              (_, idx) => (
                <span
                  key={idx}
                  aria-hidden="true"
                  className="h-5 w-5 rounded-full border border-[var(--admin-sidebar-surface)] bg-[var(--admin-sidebar-accent)] opacity-80"
                />
              ),
            )}
            {house.memberCount > 5 ? (
              <span className="ml-1 text-[11px] font-semibold text-[var(--admin-sidebar-muted)]">
                +{(house.memberCount - 5).toLocaleString()}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function HouseEditorSection({
  house,
  canEdit,
  onScrollToMembers,
}: {
  house: AdminHouse;
  canEdit: boolean;
  onScrollToMembers: () => void;
}) {
  const notify = useNotify();
  const updateMutation = useAdminUpdateHouse();

  const [draft, setDraft] = useState<HouseEditDraft>(() => houseToDraft(house));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);

  const dirtyCount = canEdit ? countHouseDraftChanges(house, draft) : 0;
  const isDirty = dirtyCount > 0;
  const descLen = Array.from(draft.description).length;
  const mottoLen = Array.from(draft.motto).length;

  const handleSave = async () => {
    if (!canEdit || !isDirty) return;
    const localErrors = validateHouseDraft(draft);
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    const payload = buildHousePatchPayload(house, draft);
    try {
      const res = await updateMutation.mutateAsync({
        id: house.id,
        body: payload,
      });
      setDraft(houseToDraft(res.house));
      setFieldErrors({});
      notify.success(`บันทึกข้อมูล${house.name}แล้ว`);
    } catch (error) {
      const mapped = mapAdminValidationErrors(error);
      setFieldErrors(mapped.fieldErrors);
      notify.error("บันทึกข้อมูลบ้านไม่สำเร็จ", {
        description: mapped.formError ?? getAdminErrorMessage(error),
      });
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={house.name}
        subtitle="แก้คำอธิบาย คำขวัญ และมาสคอต · ชื่อบ้านและสีธีมเปลี่ยนผ่านโค้ดเท่านั้น"
        actions={
          <AdminButton
            variant="secondary"
            leftIcon={<Users className="h-4 w-4" />}
            onClick={onScrollToMembers}
          >
            ดูสมาชิก {house.memberCount.toLocaleString()} คน
          </AdminButton>
        }
      />

      {!canEdit ? (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl border border-[var(--admin-info-border)] bg-[var(--admin-info-soft)] px-4 py-3 text-xs font-medium text-[var(--admin-info)]"
        >
          <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            บัญชี staff ดูข้อมูลบ้านได้อย่างเดียว การแก้ไขคำขวัญ คำอธิบาย
            และมาสคอต ทำได้เฉพาะ super_admin
          </span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_296px]">
        {/* Left: Edit Form */}
        <div className="space-y-4">
          {/* Locked Read-only Name & Theme Card */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-semibold text-[var(--admin-ink)]">
                ชื่อบ้าน
              </span>
              <div className="mt-1.5 flex h-10 items-center justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-3.5 text-sm font-semibold text-[var(--admin-ink-muted)]">
                <span>{house.name}</span>
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <p className="mt-1 text-[11px] text-[var(--admin-ink-faint)]">
                แก้ในโค้ด แล้ว deploy
              </p>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--admin-ink)]">
                สีธีม
              </span>
              <div className="mt-1.5 flex h-10 items-center justify-between rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] px-3.5 text-sm text-[var(--admin-ink-muted)]">
                <span className="inline-flex items-center gap-2 truncate font-mono text-xs">
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-[var(--admin-border-strong)]"
                    style={
                      house.color ? { backgroundColor: house.color } : undefined
                    }
                  />
                  <span>
                    {house.themeKey ?? "default"}
                    {house.color ? ` · ${house.color}` : ""}
                  </span>
                </span>
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </div>
              <p className="mt-1 text-[11px] text-[var(--admin-ink-faint)]">
                ใช้ token จาก [02] FE-02
              </p>
            </div>
          </div>

          {/* Motto & Description Card */}
          <div className="space-y-4 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            <label className="block">
              <span className="flex items-center justify-between text-xs font-semibold text-[var(--admin-ink)]">
                <span className="inline-flex items-center gap-1.5">
                  <span>คำขวัญ</span>
                  {canEdit &&
                  (draft.motto.trim() || null) !== (house.motto ?? null) ? (
                    <span className="text-[11px] font-medium text-[var(--admin-primary)]">
                      แก้ไขแล้ว
                    </span>
                  ) : null}
                </span>
                <span className="font-normal text-[var(--admin-ink-faint)]">
                  {mottoLen} / {MAX_HOUSE_MOTTO}
                </span>
              </span>
              <input
                type="text"
                disabled={!canEdit}
                maxLength={MAX_HOUSE_MOTTO}
                value={draft.motto}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, motto: e.target.value }));
                  if (fieldErrors.motto) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.motto;
                      return next;
                    });
                  }
                }}
                placeholder="เช่น ล้มได้ แต่ลุกให้ไวกว่าเดิม"
                className="mt-1.5 h-10 w-full rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none disabled:bg-[var(--admin-surface-subtle)] disabled:text-[var(--admin-ink-muted)]"
              />
              {fieldErrors.motto ? (
                <span className="mt-1 block text-xs text-[var(--admin-danger)]">
                  {fieldErrors.motto}
                </span>
              ) : null}
            </label>

            <label className="block">
              <span className="flex items-center justify-between text-xs font-semibold text-[var(--admin-ink)]">
                <span>คำอธิบายบ้าน</span>
                <span className="font-normal text-[var(--admin-ink-faint)]">
                  {descLen} / {MAX_HOUSE_DESCRIPTION}
                </span>
              </span>
              <textarea
                rows={4}
                disabled={!canEdit}
                maxLength={MAX_HOUSE_DESCRIPTION}
                value={draft.description}
                onChange={(e) => {
                  setDraft((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }));
                  if (fieldErrors.description) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.description;
                      return next;
                    });
                  }
                }}
                placeholder="เล่าจุดเด่นและบรรยากาศของบ้านให้น้องๆ รู้จัก"
                className="mt-1.5 w-full rounded-xl border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3.5 py-2.5 text-sm text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none disabled:bg-[var(--admin-surface-subtle)] disabled:text-[var(--admin-ink-muted)]"
              />
              {fieldErrors.description ? (
                <span className="mt-1 block text-xs text-[var(--admin-danger)]">
                  {fieldErrors.description}
                </span>
              ) : null}
            </label>
          </div>

          {/* Mascot Catalog Card */}
          <div className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-xs font-semibold text-[var(--admin-ink)]">
                มาสคอต
              </span>
              <span className="text-xs text-[var(--admin-ink-faint)]">
                เลือกจากชุดภาพที่มี ยังอัปโหลดเองไม่ได้ในรอบแรก
              </span>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-8 lg:grid-cols-4 xl:grid-cols-8">
              {HOUSE_IMAGE_CATALOG.map((item) => (
                <MascotTile
                  key={item.path}
                  path={item.path}
                  label={item.label}
                  selected={draft.imageReference === item.path}
                  disabled={!canEdit}
                  onSelect={() =>
                    setDraft((prev) => ({ ...prev, imageReference: item.path }))
                  }
                />
              ))}
            </div>

            {fieldErrors.imageReference ? (
              <span className="mt-2 block text-xs text-[var(--admin-danger)]">
                {fieldErrors.imageReference}
              </span>
            ) : null}
          </div>
        </div>

        {/* Right: Live Mobile Preview */}
        <HouseMobilePreview house={house} draft={draft} />
      </div>

      {/* Sticky Dirty Save Bar */}
      {canEdit ? (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-5 py-3.5 ${
            isDirty
              ? "border-[var(--admin-warning-border)] bg-[var(--admin-warning-soft)]"
              : "border-[var(--admin-border)] bg-[var(--admin-surface)]"
          }`}
        >
          <p className="text-xs font-semibold text-[var(--admin-warning)]">
            {isDirty
              ? `แก้ไข ${dirtyCount} ช่อง ยังไม่ได้บันทึก`
              : "ข้อมูลทั้งหมดบันทึกเรียบร้อยแล้ว"}
          </p>
          <div className="flex items-center gap-2">
            <AdminButton
              variant="secondary"
              disabled={!isDirty || updateMutation.isPending}
              onClick={() => setDiscardDialogOpen(true)}
            >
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

      <UnsavedChangesGuard
        dirty={isDirty}
        dirtyCount={dirtyCount}
        open={discardDialogOpen}
        onStay={() => setDiscardDialogOpen(false)}
        onDiscard={() => {
          setDiscardDialogOpen(false);
          setDraft(houseToDraft(house));
          setFieldErrors({});
        }}
      />
    </div>
  );
}

export function AdminHouseDetailClient({ houseId }: { houseId: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const mockScenario = getAdminMockScenario();
  const membersSectionRef = useRef<HTMLElement | null>(null);

  const [cursorStack, setCursorStack] = useState<Array<string | null>>([null]);
  const currentCursor = cursorStack[cursorStack.length - 1] ?? null;

  const houseQuery = useAdminHouse(houseId, {
    limit: MEMBERS_PAGE_LIMIT,
    cursor: currentCursor,
  });

  const adminRole =
    user?.role === "admin"
      ? user.adminRole
      : mockScenario
        ? getMockAdminActor(mockScenario).adminRole
        : null;
  const canEdit = hasAdminRolePermission(adminRole, "houses.write");

  const memberColumns: Array<AdminTableColumn<AdminHouseMember>> = [
    {
      key: "lgId",
      header: "LG ID",
      render: (row) => (
        <span className="font-mono text-xs font-bold text-[var(--admin-ink)]">
          {row.lgId}
        </span>
      ),
    },
    {
      key: "name",
      header: "ชื่อที่แสดง / ชื่อจริง",
      render: (row) => (
        <div>
          <p className="font-semibold text-[var(--admin-ink)]">
            {row.displayName || row.nickname || row.lgId}
          </p>
          <p className="text-xs text-[var(--admin-ink-muted)]">
            {[row.firstName, row.lastName].filter(Boolean).join(" ") || "-"}
          </p>
        </div>
      ),
    },
    {
      key: "onboarding",
      header: "Onboarding",
      render: (row) => (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.onboardingCompletedAt
              ? "bg-[var(--admin-success-soft)] text-[var(--admin-success)]"
              : "bg-[var(--admin-warning-soft)] text-[var(--admin-warning)]"
          }`}
        >
          {row.onboardingCompletedAt ? "เสร็จแล้ว" : "ยังไม่เสร็จ"}
        </span>
      ),
    },
    {
      key: "status",
      header: "สถานะ",
      render: (row) => (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            row.deactivatedAt
              ? "bg-[var(--admin-surface-hover)] text-[var(--admin-ink-muted)]"
              : "bg-[var(--admin-success-soft)] text-[var(--admin-success)]"
          }`}
        >
          {row.deactivatedAt ? "ปิดบัญชี" : "ใช้งาน"}
        </span>
      ),
    },
  ];

  const house = houseQuery.data?.house;
  const members = houseQuery.data?.members.items ?? [];

  return (
    <AdminPermissionGate permission="houses.read">
      {houseQuery.error ? (
        <ErrorState
          title="โหลดข้อมูลบ้านไม่สำเร็จ"
          description={getAdminErrorMessage(houseQuery.error)}
          onRetry={() => void houseQuery.refetch()}
        />
      ) : houseQuery.isLoading || !house ? (
        <div
          role="status"
          aria-label="กำลังโหลดข้อมูลบ้าน"
          className="space-y-4"
        >
          <div className="h-10 w-48 animate-pulse rounded-xl bg-[var(--admin-skeleton)]" />
          <div className="h-80 w-full animate-pulse rounded-2xl bg-[var(--admin-skeleton)]" />
        </div>
      ) : (
        <div className="space-y-8">
          <HouseEditorSection
            key={`${house.id}-${house.updatedAt}`}
            house={house}
            canEdit={canEdit}
            onScrollToMembers={() =>
              membersSectionRef.current?.scrollIntoView({ behavior: "smooth" })
            }
          />

          <section ref={membersSectionRef} className="space-y-3">
            <h2 className="text-base font-extrabold text-[var(--admin-ink)]">
              สมาชิกใน{house.name} ({house.memberCount.toLocaleString()} คนใช้งาน)
            </h2>

            <AdminDataTable
              caption={`รายชื่อสมาชิกใน${house.name}`}
              columns={memberColumns}
              rows={members}
              rowKey={(m) => m.id}
              rowClassName={(m) => (m.deactivatedAt ? "opacity-60" : "")}
              onRowClick={(m) => router.push(`/admin/campers/${m.id}`)}
              rowActions={(m) => (
                <button
                  type="button"
                  aria-label={`เปิดข้อมูล ${m.lgId}`}
                  onClick={() => router.push(`/admin/campers/${m.id}`)}
                  className="rounded-lg p-1.5 text-[var(--admin-ink-muted)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-ink)]"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              emptyTitle="ยังไม่มีสมาชิกในบ้านนี้"
              emptyDescription="สามารถกำหนดหรือย้ายบ้านให้น้องได้จากหน้าผู้เข้าค่าย"
              pagination={{
                mode: "cursor",
                hasPrev: cursorStack.length > 1,
                hasNext: Boolean(houseQuery.data?.members.nextCursor),
                onPrev: () =>
                  setCursorStack((prev) =>
                    prev.length > 1 ? prev.slice(0, -1) : prev,
                  ),
                onNext: () => {
                  const next = houseQuery.data?.members.nextCursor;
                  if (next) setCursorStack((prev) => [...prev, next]);
                },
                summaryText: `หน้า ${cursorStack.length} · แสดง ${members.length} คน`,
              }}
            />
          </section>
        </div>
      )}
    </AdminPermissionGate>
  );
}
