"use client";

import { useMemo, useState } from "react";
import { Check, Lock, MoreHorizontal, Search } from "lucide-react";
import {
  AdminButton,
  AdminDataTable,
  AdminPageHeader,
  ConfirmDialog,
  UnsavedChangesGuard,
  type AdminTableColumn,
  type AdminTableSortState,
} from "@/components/admin/ui";
import { NotifyProvider } from "@/components/providers/NotifyProvider";
import { useNotify } from "@/hooks/useNotify";
import { createMockCampers } from "@/mocks/admin/fixtures";
import type { AdminCamper } from "@/types/admin";

const ALL_MOCK_CAMPERS = createMockCampers(2000);
const PAGE_SIZE = 10;

function AdminUiKitShowcase() {
  const notify = useNotify();

  const [datasetSize, setDatasetSize] = useState<0 | 1 | 50 | 2000>(50);
  const [tableMode, setTableMode] = useState<"ready" | "loading" | "error">(
    "ready",
  );
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<AdminTableSortState>({
    key: "lgId",
    direction: "asc",
  });
  const [page, setPage] = useState(1);

  const [normalDialogOpen, setNormalDialogOpen] = useState(false);
  const [dangerDialogOpen, setDangerDialogOpen] = useState(false);
  const [unsavedOpen, setUnsavedOpen] = useState(false);

  const sliced = useMemo(
    () => ALL_MOCK_CAMPERS.slice(0, datasetSize),
    [datasetSize],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? sliced.filter((c) =>
          `${c.lgId} ${c.displayName ?? ""} ${c.firstName ?? ""}`
            .toLowerCase()
            .includes(q),
        )
      : sliced;

    return [...list].sort((a, b) => {
      const av = sort.key === "lgId" ? a.lgId : (a.displayName ?? a.lgId);
      const bv = sort.key === "lgId" ? b.lgId : (b.displayName ?? b.lgId);
      const cmp = av.localeCompare(bv, "th");
      return sort.direction === "asc" ? cmp : -cmp;
    });
  }, [sliced, search, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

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
        <div>
          <p className="font-semibold text-[var(--admin-ink)]">
            {row.displayName ?? row.lgId}
          </p>
          <p className="text-xs text-[var(--admin-ink-muted)]">
            {row.firstName} {row.lastName}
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

  return (
    <main className="min-h-dvh bg-[var(--admin-bg)] px-4 py-8 text-[var(--admin-ink)] sm:px-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <AdminPageHeader
          title="Admin UI Kit Demo (IT-07-FE-02)"
          subtitle="ตรวจสอบ Toast, Confirm Dialog, Data Table (0 / 1 / 50 / 2,000 แถว), Empty / Error / Loading และ Unsaved Changes Guard"
          actions={
            <>
              <AdminButton
                variant="secondary"
                onClick={() =>
                  notify.success("บันทึกข้อมูลน้องมิวแล้ว", {
                    action: {
                      label: "ดูบันทึก",
                      onClick: () => {},
                    },
                  })
                }
              >
                Toast สำเร็จ
              </AdminButton>
              <AdminButton
                variant="danger-outline"
                onClick={() =>
                  notify.error("บันทึกไม่สำเร็จ", {
                    description: "เชื่อมต่อไม่ได้ ข้อมูลที่กรอกยังอยู่",
                    action: {
                      label: "ลองใหม่",
                      onClick: () => {},
                    },
                  })
                }
              >
                Toast ผิดพลาด (ค้าง)
              </AdminButton>
              <AdminButton
                variant="secondary"
                onClick={() =>
                  notify.warning("นำเข้าแล้ว 208 คน", {
                    description: "ข้าม 12 แถวที่มีปัญหา",
                  })
                }
              >
                Toast เตือน
              </AdminButton>
            </>
          }
        />

        {/* Dialog Triggers */}
        <section className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
          <AdminButton
            variant="primary"
            leftIcon={<Check className="h-4 w-4" />}
            onClick={() => setNormalDialogOpen(true)}
          >
            Confirm ปกติ
          </AdminButton>
          <AdminButton
            variant="danger"
            leftIcon={<Lock className="h-4 w-4" />}
            onClick={() => setDangerDialogOpen(true)}
          >
            Confirm อันตราย (พิมพ์ยืนยัน + เหตุผล)
          </AdminButton>
          <AdminButton
            variant="secondary"
            onClick={() => setUnsavedOpen(true)}
          >
            Unsaved Changes Guard
          </AdminButton>
        </section>

        {/* DataTable with 0 / 1 / 50 / 2,000 switcher */}
        <AdminDataTable
          caption="ตัวอย่างตารางผู้เข้าค่าย"
          columns={columns}
          rows={pageRows}
          rowKey={(r) => r.id}
          sort={sort}
          onSortChange={(next) => {
            setSort(next);
            setPage(1);
          }}
          isLoading={tableMode === "loading"}
          errorTitle={tableMode === "error" ? "โหลดรายชื่อไม่สำเร็จ" : undefined}
          errorDescription={
            tableMode === "error" ? "ตรวจเน็ตแล้วลองอีกครั้ง" : undefined
          }
          onRetry={() => setTableMode("ready")}
          emptyTitle={
            search
              ? `ไม่พบผู้เข้าค่ายที่ตรงกับ "${search}"`
              : "ยังไม่มีข้อมูลผู้เข้าค่าย"
          }
          emptyDescription="ลองค้นด้วย LG ID หรือชื่อจริง หรือเปลี่ยนขนาดชุดข้อมูลทดสอบ"
          emptyActionLabel={search ? "ล้างตัวกรอง" : undefined}
          onEmptyAction={search ? () => setSearch("") : undefined}
          onRowClick={(row) =>
            notify.info(`เลือก ${row.displayName ?? row.lgId} (${row.lgId})`)
          }
          rowActions={(row) => (
            <button
              type="button"
              aria-label={`จัดการ ${row.lgId}`}
              onClick={() => notify.info(`เปิดเมนูของ ${row.lgId}`)}
              className="rounded-lg p-1.5 text-[var(--admin-ink-muted)] hover:bg-[var(--admin-surface-hover)]"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          )}
          filterBar={
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--admin-ink-faint)]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="ค้นหา LG ID หรือชื่อ"
                  className="h-10 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-subtle)] pr-3 pl-9 text-sm text-[var(--admin-ink)] placeholder:text-[var(--admin-ink-faint)] focus:border-[var(--admin-primary)] focus:bg-[var(--admin-surface)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {([0, 1, 50, 2000] as const).map((count) => (
                  <AdminButton
                    key={count}
                    size="sm"
                    variant={
                      tableMode === "ready" && datasetSize === count
                        ? "primary"
                        : "secondary"
                    }
                    onClick={() => {
                      setTableMode("ready");
                      setDatasetSize(count);
                      setPage(1);
                    }}
                  >
                    {count.toLocaleString()} แถว
                  </AdminButton>
                ))}
                <AdminButton
                  size="sm"
                  variant={tableMode === "loading" ? "primary" : "secondary"}
                  onClick={() => setTableMode("loading")}
                >
                  Loading
                </AdminButton>
                <AdminButton
                  size="sm"
                  variant={tableMode === "error" ? "danger" : "secondary"}
                  onClick={() => setTableMode("error")}
                >
                  Error
                </AdminButton>
              </div>
            </div>
          }
          pagination={{
            mode: "pages",
            page: safePage,
            totalPages,
            totalItems: filtered.length,
            pageSize: PAGE_SIZE,
            onPageChange: setPage,
          }}
        />
      </div>

      <ConfirmDialog
        open={normalDialogOpen}
        variant="normal"
        title="เผยแพร่ FAQ 3 ข้อ?"
        description="น้องจะเห็นทันทีในหน้า FAQ"
        confirmLabel="เผยแพร่"
        confirmIcon={<Check className="h-4 w-4" />}
        onClose={() => setNormalDialogOpen(false)}
        onConfirm={() => {
          setNormalDialogOpen(false);
          notify.success("เผยแพร่ FAQ 3 ข้อแล้ว");
        }}
      />

      <ConfirmDialog
        open={dangerDialogOpen}
        variant="danger"
        title="ปิดบัญชีน้องมิว (LG26-0002)?"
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
        requireTypedText="LG26-0002"
        confirmLabel="ปิดบัญชี"
        confirmIcon={<Lock className="h-4 w-4" />}
        onClose={() => setDangerDialogOpen(false)}
        onConfirm={({ reason }) => {
          setDangerDialogOpen(false);
          notify.success(`ปิดบัญชีน้องมิวแล้ว (${reason})`);
        }}
      />

      <UnsavedChangesGuard
        dirty={unsavedOpen}
        dirtyCount={1}
        open={unsavedOpen}
        onStay={() => setUnsavedOpen(false)}
        onDiscard={() => {
          setUnsavedOpen(false);
          notify.info("ยกเลิกการแก้ไขที่ยังไม่บันทึกแล้ว");
        }}
      />
    </main>
  );
}

export function DevAdminUiClient() {
  return (
    <NotifyProvider>
      <AdminUiKitShowcase />
    </NotifyProvider>
  );
}
