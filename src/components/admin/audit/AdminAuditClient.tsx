"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Download } from "lucide-react";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { formatAdminThaiDate } from "@/components/admin/campers/camper-admin-helpers";
import {
  AdminButton,
  AdminDataTable,
  AdminPageHeader,
  type AdminTableColumn,
} from "@/components/admin/ui";
import { useAdminAudit } from "@/hooks/useAdminAudit";
import { useAdminHouses } from "@/hooks/useAdminHouses";
import { useNotify } from "@/hooks/useNotify";
import {
  getAdminErrorMessage,
  type AdminAuditAction,
  type AdminAuditEntityType,
  type AdminAuditEntry,
} from "@/types/admin";
import {
  AUDIT_ACTION_LABELS,
  AUDIT_ENTITY_LABELS,
  buildAuditExportCsv,
  computeDateRangeFromPreset,
  extractAuditDiffs,
} from "./audit-helpers";

const PAGE_LIMIT = 25;

export function AdminAuditClient() {
  const notify = useNotify();

  const [actionFilter, setActionFilter] = useState<"" | AdminAuditAction>("");
  const [entityFilter, setEntityFilter] = useState<"" | AdminAuditEntityType>(
    "",
  );
  const [rangePreset, setRangePreset] = useState<"7d" | "30d" | "all">("7d");
  const [cursorStack, setCursorStack] = useState<Array<string | null>>([null]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const dateRange = useMemo(
    () => computeDateRangeFromPreset(rangePreset),
    [rangePreset],
  );
  const currentCursor = cursorStack[cursorStack.length - 1] ?? null;

  const auditQuery = useAdminAudit({
    action: actionFilter || undefined,
    entityType: entityFilter || undefined,
    from: dateRange.from,
    to: dateRange.to,
    limit: PAGE_LIMIT,
    cursor: currentCursor,
  });

  const housesQuery = useAdminHouses();
  const houseNameMap = useMemo(
    () => new Map((housesQuery.data?.items ?? []).map((h) => [h.id, h.name])),
    [housesQuery.data?.items],
  );

  const entries = auditQuery.data?.items ?? [];
  const activeEntry =
    entries.find((e) => e.id === selectedId) ?? entries[0] ?? null;

  const hasFilters =
    Boolean(actionFilter) || Boolean(entityFilter) || rangePreset !== "all";

  const handleExportCsv = () => {
    const csv = buildAuditExportCsv(entries);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `lg26-admin-audit-page-${cursorStack.length}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify.success(`ส่งออกบันทึกการแก้ไข ${entries.length} รายการแล้ว`);
  };

  const columns: Array<AdminTableColumn<AdminAuditEntry>> = [
    {
      key: "createdAt",
      header: "เวลา",
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-[var(--admin-ink-muted)]">
          {formatAdminThaiDate(row.createdAt)}
        </span>
      ),
    },
    {
      key: "adminId",
      header: "ผู้ดูแล",
      render: (row) => (
        <span className="font-mono text-xs text-[var(--admin-ink)]">
          {row.adminId.slice(0, 8)}
        </span>
      ),
    },
    {
      key: "action",
      header: "การกระทำ",
      render: (row) => (
        <span className="font-semibold text-[var(--admin-ink)]">
          {AUDIT_ACTION_LABELS[row.action] ?? row.action}
        </span>
      ),
    },
    {
      key: "entity",
      header: "รายการ",
      render: (row) => (
        <span className="text-xs text-[var(--admin-ink-secondary)]">
          {AUDIT_ENTITY_LABELS[row.entityType] ?? row.entityType} ·{" "}
          <span className="font-mono">{row.entityId.slice(0, 8)}</span>
        </span>
      ),
    },
    {
      key: "fields",
      header: "ฟิลด์",
      render: (row) => {
        const diffs = extractAuditDiffs(row, houseNameMap);
        return (
          <span className="text-xs text-[var(--admin-ink-muted)]">
            {diffs.length > 0 ? diffs.map((d) => d.label).join(", ") : "-"}
          </span>
        );
      },
    },
  ];

  const activeDiffs = activeEntry
    ? extractAuditDiffs(activeEntry, houseNameMap)
    : [];

  return (
    <AdminPermissionGate permission="audit.read">
      <div className="space-y-5">
        <AdminPageHeader
          title="บันทึกการแก้ไข"
          subtitle="บันทึกเฉพาะงานในส่วนผู้ดูแล: แก้ไข ย้ายบ้าน นำเข้า ปิดบัญชี แก้ไขบ้าน · ดูได้เฉพาะ super_admin"
          actions={
            <AdminButton
              variant="secondary"
              leftIcon={<Download className="h-4 w-4" />}
              disabled={entries.length === 0}
              onClick={handleExportCsv}
            >
              ส่งออก CSV
            </AdminButton>
          }
        />

        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1.65fr_1fr]">
          {/* Left: Filterable Audit Table */}
          <AdminDataTable
            caption="ตารางบันทึกการแก้ไขระบบผู้ดูแล"
            columns={columns}
            rows={entries}
            rowKey={(row) => row.id}
            onRowClick={(row) => setSelectedId(row.id)}
            rowClassName={(row) =>
              activeEntry?.id === row.id
                ? "bg-[var(--admin-surface-active)]"
                : ""
            }
            isLoading={auditQuery.isLoading}
            errorTitle={
              auditQuery.error ? "โหลดบันทึกการแก้ไขไม่สำเร็จ" : undefined
            }
            errorDescription={
              auditQuery.error
                ? getAdminErrorMessage(auditQuery.error)
                : undefined
            }
            onRetry={() => void auditQuery.refetch()}
            emptyTitle="ไม่พบบันทึกการแก้ไขตามตัวกรองนี้"
            emptyDescription="ลองเปลี่ยนช่วงวันที่หรือประเภทการกระทำเพื่อดูรายการอื่น"
            emptyActionLabel={hasFilters ? "ล้างตัวกรอง" : undefined}
            onEmptyAction={
              hasFilters
                ? () => {
                    setActionFilter("");
                    setEntityFilter("");
                    setRangePreset("all");
                    setCursorStack([null]);
                  }
                : undefined
            }
            filterBar={
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="กรองตามการกระทำ"
                  value={actionFilter}
                  onChange={(e) => {
                    setActionFilter(e.target.value as "" | AdminAuditAction);
                    setCursorStack([null]);
                  }}
                  className="h-9 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-medium text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
                >
                  <option value="">การกระทำ: ทั้งหมด</option>
                  {(
                    Object.entries(AUDIT_ACTION_LABELS) as Array<
                      [AdminAuditAction, string]
                    >
                  ).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="กรองตามประเภทข้อมูล"
                  value={entityFilter}
                  onChange={(e) => {
                    setEntityFilter(
                      e.target.value as "" | AdminAuditEntityType,
                    );
                    setCursorStack([null]);
                  }}
                  className="h-9 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-medium text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
                >
                  <option value="">ประเภท: ทั้งหมด</option>
                  {(
                    Object.entries(AUDIT_ENTITY_LABELS) as Array<
                      [AdminAuditEntityType, string]
                    >
                  ).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="กรองตามช่วงวันที่"
                  value={rangePreset}
                  onChange={(e) => {
                    setRangePreset(e.target.value as "7d" | "30d" | "all");
                    setCursorStack([null]);
                  }}
                  className="h-9 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-medium text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
                >
                  <option value="7d">ช่วงวันที่: 7 วันล่าสุด</option>
                  <option value="30d">ช่วงวันที่: 30 วันล่าสุด</option>
                  <option value="all">ช่วงวันที่: ทั้งหมด</option>
                </select>
              </div>
            }
            pagination={{
              mode: "cursor",
              hasPrev: cursorStack.length > 1,
              hasNext: Boolean(auditQuery.data?.nextCursor),
              onPrev: () =>
                setCursorStack((prev) =>
                  prev.length > 1 ? prev.slice(0, -1) : prev,
                ),
              onNext: () => {
                const next = auditQuery.data?.nextCursor;
                if (next) setCursorStack((prev) => [...prev, next]);
              },
              summaryText: `หน้า ${cursorStack.length} · แสดง ${entries.length} รายการ`,
            }}
          />

          {/* Right: Before/After Diff Detail Card (matches Image #3) */}
          <aside className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5">
            {activeEntry ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-[var(--admin-ink-muted)]">
                    {formatAdminThaiDate(activeEntry.createdAt)}
                  </p>
                  <h2 className="mt-1 text-base font-extrabold text-[var(--admin-ink)]">
                    {AUDIT_ACTION_LABELS[activeEntry.action] ??
                      activeEntry.action}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--admin-ink-secondary)]">
                    โดย{" "}
                    <span className="font-mono font-semibold text-[var(--admin-ink)]">
                      {activeEntry.adminId}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--admin-ink-secondary)]">
                    รายการ{" "}
                    <span className="font-semibold text-[var(--admin-ink)]">
                      {AUDIT_ENTITY_LABELS[activeEntry.entityType]}
                    </span>{" "}
                    · <span className="font-mono">{activeEntry.entityId}</span>
                  </p>
                </div>

                <div className="space-y-2.5 border-t border-[var(--admin-border-subtle)] pt-4">
                  <p className="text-xs font-bold text-[var(--admin-ink)]">
                    ฟิลด์ที่เปลี่ยน
                  </p>

                  {activeDiffs.length > 0 ? (
                    activeDiffs.map((diff) => (
                      <div
                        key={diff.field}
                        className="overflow-hidden rounded-xl border border-[var(--admin-border)] text-xs"
                      >
                        <div className="bg-[var(--admin-surface-subtle)] px-3 py-2 font-semibold text-[var(--admin-ink)]">
                          {diff.label}
                        </div>
                        <div className="bg-[var(--admin-danger-soft)] px-3 py-2 text-[var(--admin-danger)]">
                          ก่อนหน้า: {diff.before}
                        </div>
                        <div className="bg-[var(--admin-success-soft)] px-3 py-2 font-semibold text-[var(--admin-success)]">
                          หลังแก้: {diff.after}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="rounded-xl bg-[var(--admin-surface-subtle)] px-3 py-3 text-xs text-[var(--admin-ink-muted)]">
                      ไม่มีรายละเอียดค่าก่อน/หลังที่บันทึก (ฟิลด์ข้อความอิสระถูกสงวนไว้เพื่อความเป็นส่วนตัว)
                    </p>
                  )}
                </div>

                {activeEntry.entityType === "camper" ? (
                  <Link
                    href={`/admin/campers/${activeEntry.entityId}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--admin-primary)] hover:underline"
                  >
                    <span>เปิดข้อมูลผู้เข้าค่าย</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : activeEntry.entityType === "house" ? (
                  <Link
                    href={`/admin/houses/${activeEntry.entityId}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--admin-primary)] hover:underline"
                  >
                    <span>เปิดข้อมูลบ้าน</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : null}
              </div>
            ) : (
              <p className="py-10 text-center text-xs text-[var(--admin-ink-muted)]">
                เลือกรายการทางซ้ายเพื่อดูรายละเอียดการเปลี่ยนแปลง
              </p>
            )}
          </aside>
        </div>
      </div>
    </AdminPermissionGate>
  );
}
