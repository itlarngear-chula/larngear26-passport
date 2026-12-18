"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Download,
  Info,
  MoreHorizontal,
  Search,
  Upload,
} from "lucide-react";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import {
  AdminButton,
  AdminDataTable,
  AdminPageHeader,
  type AdminTableColumn,
  type AdminTableSortState,
} from "@/components/admin/ui";
import { hasAdminRolePermission } from "@/config/admin-nav";
import { useAdminCampers } from "@/hooks/useAdminCampers";
import { useAdminDashboard } from "@/hooks/useAdminDashboard";
import { useAdminHouses } from "@/hooks/useAdminHouses";
import { useAuth } from "@/hooks/useAuth";
import { useNotify } from "@/hooks/useNotify";
import { getAdminMockScenario, getMockAdminActor } from "@/mocks/admin/mock";
import {
  getAdminErrorMessage,
  type AdminCamper,
  type AdminCamperSort,
} from "@/types/admin";
import {
  buildCampersExportCsv,
  formatAdminThaiDate,
} from "./camper-admin-helpers";
import { CamperDetailDrawer } from "./CamperDetailDrawer";

const PAGE_LIMIT = 25;

function toApiSort(sort: AdminTableSortState): AdminCamperSort {
  if (sort.key === "name") {
    return sort.direction === "asc" ? "name_asc" : "name_desc";
  }
  return sort.direction === "asc" ? "lg_id_asc" : "lg_id_desc";
}

export function AdminCampersClient() {
  const { user } = useAuth();
  const notify = useNotify();
  const mockScenario = getAdminMockScenario();

  const adminRole =
    user?.role === "admin"
      ? user.adminRole
      : mockScenario
        ? getMockAdminActor(mockScenario).adminRole
        : null;

  // Per UXUI-02 & IT-190 AC: staff is read-only on Campers
  const isSuperAdmin = adminRole === "super_admin";
  const canEdit = isSuperAdmin && hasAdminRolePermission(adminRole, "campers.write");
  const canReassignHouse = hasAdminRolePermission(adminRole, "campers.reassign");
  const canDeactivate = hasAdminRolePermission(adminRole, "campers.deactivate");
  const canResetOnboarding = hasAdminRolePermission(
    adminRole,
    "campers.onboarding.reset",
  );
  const canImport = hasAdminRolePermission(adminRole, "campers.import");

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [houseFilter, setHouseFilter] = useState("");
  const [onboardedFilter, setOnboardedFilter] = useState<"all" | "true" | "false">("all");
  const [activeFilter, setActiveFilter] = useState<"all" | "true" | "false">("all");
  const [sort, setSort] = useState<AdminTableSortState>({
    key: "lgId",
    direction: "asc",
  });
  const [cursorStack, setCursorStack] = useState<Array<string | null>>([null]);
  const [selectedCamperId, setSelectedCamperId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setCursorStack([null]);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const currentCursor = cursorStack[cursorStack.length - 1] ?? null;

  const campersQuery = useAdminCampers({
    q: debouncedQuery || undefined,
    houseId: houseFilter || undefined,
    onboarded:
      onboardedFilter === "all" ? undefined : onboardedFilter === "true",
    active: activeFilter === "all" ? undefined : activeFilter === "true",
    sort: toApiSort(sort),
    limit: PAGE_LIMIT,
    cursor: currentCursor,
  });

  const housesQuery = useAdminHouses();
  const dashboardQuery = useAdminDashboard();

  const houses = useMemo(
    () => housesQuery.data?.items ?? [],
    [housesQuery.data?.items],
  );
  const houseMap = useMemo(
    () => new Map(houses.map((h) => [h.id, h])),
    [houses],
  );
  const houseNameMap = useMemo(
    () => new Map(houses.map((h) => [h.id, h.name])),
    [houses],
  );

  const campers = campersQuery.data?.items ?? [];
  const selectedCamper =
    campers.find((c) => c.id === selectedCamperId) ?? null;

  const hasFilters =
    Boolean(debouncedQuery) ||
    Boolean(houseFilter) ||
    onboardedFilter !== "all" ||
    activeFilter !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setDebouncedQuery("");
    setHouseFilter("");
    setOnboardedFilter("all");
    setActiveFilter("all");
    setCursorStack([null]);
  };

  const handleExportCsv = () => {
    const csv = buildCampersExportCsv(campers, houseNameMap);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `lg26-campers-page-${cursorStack.length}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify.success(`ส่งออกรายชื่อ ${campers.length} คนเรียบร้อยแล้ว`);
  };

  const summary = dashboardQuery.data?.campers;
  const subtitle = summary
    ? `${summary.total.toLocaleString()} คน · ใช้งาน ${summary.active.toLocaleString()} · ปิดบัญชี ${summary.deactivated.toLocaleString()}`
    : "จัดการรายชื่อผู้เข้าค่าย ค้นหา ย้ายบ้าน และนำเข้าไฟล์ CSV";

  const columns: Array<AdminTableColumn<AdminCamper>> = [
    {
      key: "lgId",
      header: "LG ID",
      sortable: true,
      render: (row) => (
        <span className="font-mono text-xs font-bold text-[var(--admin-ink)]">
          {row.lgId}
        </span>
      ),
    },
    {
      key: "name",
      header: "ชื่อที่แสดง / ชื่อจริง",
      sortable: true,
      render: (row) => (
        <div className="min-w-0">
          <p className="truncate font-semibold text-[var(--admin-ink)]">
            {row.displayName || row.nickname || row.lgId}
          </p>
          <p className="truncate text-xs text-[var(--admin-ink-muted)]">
            {[row.firstName, row.lastName].filter(Boolean).join(" ") || "-"}
          </p>
        </div>
      ),
    },
    {
      key: "house",
      header: "บ้าน",
      render: (row) => {
        const house = row.houseId ? houseMap.get(row.houseId) : undefined;
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--admin-ink)]">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-[var(--admin-border-strong)]"
              style={house?.color ? { backgroundColor: house.color } : undefined}
            />
            <span>{house?.name ?? "ยังไม่ระบุบ้าน"}</span>
          </span>
        );
      },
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
    {
      key: "updatedAt",
      header: "แก้ไขล่าสุด",
      render: (row) => (
        <span className="text-xs text-[var(--admin-ink-muted)]">
          {formatAdminThaiDate(row.updatedAt)}
        </span>
      ),
    },
  ];

  return (
    <AdminPermissionGate permission="campers.read">
      <div className="space-y-5">
        <AdminPageHeader
          title="ผู้เข้าค่าย"
          subtitle={subtitle}
          actions={
            canImport ? (
              <>
                <AdminButton
                  variant="secondary"
                  leftIcon={<Download className="h-4 w-4" />}
                  disabled={campers.length === 0}
                  onClick={handleExportCsv}
                >
                  ส่งออก CSV
                </AdminButton>
                <Link
                  href="/admin/campers/import"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--admin-primary)] px-4 text-sm font-semibold text-[var(--admin-primary-ink)] transition hover:bg-[var(--admin-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--admin-primary)]"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>นำเข้า CSV</span>
                </Link>
              </>
            ) : null
          }
        />

        {/* Staff Read-Only Info Banner (matches UXUI-02) */}
        {adminRole === "staff" ? (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-2xl border border-[var(--admin-info-border)] bg-[var(--admin-info-soft)] px-4 py-3 text-xs font-medium text-[var(--admin-info)]"
          >
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              บัญชี staff ดูข้อมูลผู้เข้าค่ายได้อย่างเดียว การแก้ไข ย้ายบ้าน
              ปิดบัญชี และนำเข้า ทำได้เฉพาะ super_admin
            </span>
          </div>
        ) : null}

        <AdminDataTable
          caption="รายชื่อผู้เข้าค่าย"
          columns={columns}
          rows={campers}
          rowKey={(row) => row.id}
          sort={sort}
          onSortChange={(next) => {
            setSort(next);
            setCursorStack([null]);
          }}
          rowClassName={(row) => (row.deactivatedAt ? "opacity-60" : "")}
          onRowClick={(row) => setSelectedCamperId(row.id)}
          rowActions={(row) => (
            <button
              type="button"
              aria-label={`ดูรายละเอียด ${row.lgId}`}
              onClick={() => setSelectedCamperId(row.id)}
              className="rounded-lg p-1.5 text-[var(--admin-ink-muted)] hover:bg-[var(--admin-surface-hover)] hover:text-[var(--admin-ink)]"
            >
              {canEdit ? (
                <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
          isLoading={campersQuery.isLoading}
          errorTitle={
            campersQuery.error ? "โหลดรายชื่อผู้เข้าค่ายไม่สำเร็จ" : undefined
          }
          errorDescription={
            campersQuery.error
              ? getAdminErrorMessage(campersQuery.error)
              : undefined
          }
          onRetry={() => void campersQuery.refetch()}
          emptyTitle={
            debouncedQuery
              ? `ไม่พบผู้เข้าค่ายที่ตรงกับ "${debouncedQuery}"`
              : "ไม่พบข้อมูลผู้เข้าค่าย"
          }
          emptyDescription="ลองค้นด้วย LG ID หรือชื่อจริง หรือปรับตัวกรองใหม่"
          emptyActionLabel={hasFilters ? "ล้างตัวกรอง" : undefined}
          onEmptyAction={hasFilters ? clearFilters : undefined}
          filterBar={
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--admin-ink-faint)]" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="ค้นหา LG ID หรือชื่อ"
                  aria-label="ค้นหาผู้เข้าค่ายด้วย LG ID หรือชื่อ"
                  className="h-10 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] pr-3 pl-9 text-sm text-[var(--admin-ink)] placeholder:text-[var(--admin-ink-faint)] focus:border-[var(--admin-primary)] focus:bg-[var(--admin-surface)] focus:outline-none"
                />
              </div>

              <select
                aria-label="กรองตามบ้าน"
                value={houseFilter}
                onChange={(e) => {
                  setHouseFilter(e.target.value);
                  setCursorStack([null]);
                }}
                className="h-10 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-medium text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
              >
                <option value="">บ้าน: ทั้งหมด</option>
                {houses.map((house) => (
                  <option key={house.id} value={house.id}>
                    {house.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="กรองตามสถานะ Onboarding"
                value={onboardedFilter}
                onChange={(e) => {
                  setOnboardedFilter(
                    e.target.value as "all" | "true" | "false",
                  );
                  setCursorStack([null]);
                }}
                className="h-10 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-medium text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
              >
                <option value="all">Onboarding: ทั้งหมด</option>
                <option value="true">เสร็จแล้ว</option>
                <option value="false">ยังไม่เสร็จ</option>
              </select>

              <select
                aria-label="กรองตามสถานะบัญชี"
                value={activeFilter}
                onChange={(e) => {
                  setActiveFilter(e.target.value as "all" | "true" | "false");
                  setCursorStack([null]);
                }}
                className="h-10 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-xs font-medium text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none"
              >
                <option value="all">สถานะ: ทั้งหมด</option>
                <option value="true">ใช้งาน</option>
                <option value="false">ปิดบัญชี</option>
              </select>
            </div>
          }
          pagination={{
            mode: "cursor",
            hasPrev: cursorStack.length > 1,
            hasNext: Boolean(campersQuery.data?.nextCursor),
            onPrev: () =>
              setCursorStack((prev) =>
                prev.length > 1 ? prev.slice(0, -1) : prev,
              ),
            onNext: () => {
              const next = campersQuery.data?.nextCursor;
              if (next) {
                setCursorStack((prev) => [...prev, next]);
              }
            },
            summaryText: `หน้า ${cursorStack.length} · แสดง ${campers.length} รายการ`,
          }}
        />

        <CamperDetailDrawer
          camper={selectedCamper}
          houses={houses}
          canEdit={canEdit}
          canReassignHouse={canReassignHouse}
          canDeactivate={canDeactivate}
          canResetOnboarding={canResetOnboarding}
          onClose={() => setSelectedCamperId(null)}
        />
      </div>
    </AdminPermissionGate>
  );
}
