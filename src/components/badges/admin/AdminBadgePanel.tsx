/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  BarChart3,
  Check,
  Copy,
  Download,
  ImageOff,
  MoreHorizontal,
  Printer,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useDialogFocusTrap } from "@/components/auth/useDialogFocusTrap";
import {
  useAdminBadgeBooths,
  useAdminBadgeSummary,
  useAdminRegenerateQr,
  useAdminUpdateBooth,
} from "@/hooks/useAdminBadges";
import { getBadgeErrorMessage, type AdminBadgeBoothItem } from "@/types/badges";
import {
  buildBadgeScanQrUrl,
  formatManualCodeDisplay,
  isSafeBadgeImageInput,
  normalizeQrBaseOrigin,
  validateAdminBoothDraft,
  type AdminBoothDraft,
  type AdminBoothValidationErrors,
} from "./badge-admin-validation";
import { BadgeQrPrintSheet } from "./BadgeQrPrintSheet";
import { BoothQrCode, generateBoothQrPngDataUrl } from "./BoothQrCode";

export interface AdminBadgeNotification {
  type: "success" | "error";
  message: string;
}

export interface AdminBadgePanelProps {
  /** Callback prop for host Admin dashboard toast/notification system. */
  onNotify?: (notification: AdminBadgeNotification) => void;
}

type AdminTab = "manage" | "summary" | "print";

const subscribeNoop = () => () => {};
const configuredQrOrigin = normalizeQrBaseOrigin(
  process.env.NEXT_PUBLIC_APP_URL,
);
const getClientQrOrigin = () =>
  configuredQrOrigin ??
  normalizeQrBaseOrigin(
    typeof window !== "undefined" ? window.location.origin : null,
  );
const getServerQrOrigin = () => configuredQrOrigin;
type BoothStatusFilter = "all" | "active" | "inactive";

function toDraft(booth: AdminBadgeBoothItem): AdminBoothDraft {
  return {
    name: booth.name,
    abbreviation: booth.abbreviation,
    badgeImage: booth.badgeImage ?? "",
    isActive: booth.isActive,
  };
}

function formatThaiUpdatedAt(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "-";
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(new Date(ms));
}

function getHeatmapCellStyle(value: number, maxValue: number): string {
  if (value <= 0) {
    return "bg-[repeating-linear-gradient(-45deg,#f3f2eb,#f3f2eb_4px,#e8e6dc_4px,#e8e6dc_8px)] text-[#94a3b8]";
  }
  const ratio = maxValue > 0 ? value / maxValue : 0;
  if (ratio >= 0.8) return "bg-[#444594] text-white";
  if (ratio >= 0.55) return "bg-[#6567b5] text-white";
  if (ratio >= 0.3) return "bg-[#8587ca] text-white";
  return "bg-[#a7a9db] text-white";
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Mountable Admin panel for [10] Academic Badge Collection (IT-10-FE-03 / IT-225),
 * styled to match the Section E cream/indigo Admin design. Contains no route or
 * sidebar shell so [07] can mount it directly inside the Admin layout.
 */
export function AdminBadgePanel({ onNotify }: AdminBadgePanelProps) {
  const boothsQuery = useAdminBadgeBooths();
  const summaryQuery = useAdminBadgeSummary();
  const updateBoothMutation = useAdminUpdateBooth();
  const regenerateQrMutation = useAdminRegenerateQr();

  const [activeTab, setActiveTab] = useState<AdminTab>("manage");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<BoothStatusFilter>("all");
  const [drawerBoothId, setDrawerBoothId] = useState<string | null>(null);
  const [draftByBoothId, setDraftByBoothId] = useState<
    Record<string, AdminBoothDraft>
  >({});
  const [validationErrors, setValidationErrors] =
    useState<AdminBoothValidationErrors>({});
  const [regenTarget, setRegenTarget] = useState<AdminBadgeBoothItem | null>(
    null,
  );
  const [regenConfirmText, setRegenConfirmText] = useState("");
  const [copiedBoothId, setCopiedBoothId] = useState<string | null>(null);
  const [failedPreviewSrc, setFailedPreviewSrc] = useState<string | null>(null);
  const [downloadingBoothId, setDownloadingBoothId] = useState<string | null>(
    null,
  );

  const regenDialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocusTrap(regenDialogRef, regenTarget !== null);

  useEffect(() => {
    if (!regenTarget) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !regenerateQrMutation.isPending) {
        event.preventDefault();
        setRegenTarget(null);
        setRegenConfirmText("");
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [regenTarget, regenerateQrMutation.isPending]);

  const qrBaseOrigin = useSyncExternalStore(
    subscribeNoop,
    getClientQrOrigin,
    getServerQrOrigin,
  );

  const booths = boothsQuery.data?.booths ?? [];
  const activeBooth = booths.find((b) => b.id === drawerBoothId) ?? null;
  const activeDraft = activeBooth
    ? (draftByBoothId[activeBooth.id] ?? toDraft(activeBooth))
    : null;

  const activeCount = booths.filter((b) => b.isActive).length;
  const inactiveBooths = booths.filter((b) => !b.isActive);
  const totalScans = booths.reduce((sum, b) => sum + b.scanCount, 0);
  const maxBoothScans = Math.max(1, ...booths.map((b) => b.scanCount));
  const avgScansPerBooth =
    booths.length > 0 ? Math.round(totalScans / booths.length) : 0;

  const summaryHouses = summaryQuery.data?.houses ?? [];
  const sortedHousesByTotal = [...summaryHouses].sort(
    (a, b) => b.totalUniqueScans - a.totalUniqueScans,
  );
  const leadingHouse = sortedHousesByTotal[0] ?? null;

  const filteredBooths = booths.filter((booth) => {
    if (statusFilter === "active" && !booth.isActive) return false;
    if (statusFilter === "inactive" && booth.isActive) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      booth.name.toLowerCase().includes(q) ||
      booth.abbreviation.toLowerCase().includes(q) ||
      booth.manualCode.toLowerCase().includes(q) ||
      formatManualCodeDisplay(booth.manualCode).toLowerCase().includes(q) ||
      String(booth.number).includes(q)
    );
  });

  const updateDraftField = <K extends keyof AdminBoothDraft>(
    booth: AdminBadgeBoothItem,
    field: K,
    value: AdminBoothDraft[K],
  ) => {
    setDraftByBoothId((prev) => {
      const base = prev[booth.id] ?? toDraft(booth);
      return {
        ...prev,
        [booth.id]: { ...base, [field]: value },
      };
    });
    const fieldKey: keyof AdminBoothDraft = field;
    if (
      fieldKey === "name" ||
      fieldKey === "abbreviation" ||
      fieldKey === "badgeImage"
    ) {
      if (validationErrors[fieldKey]) {
        setValidationErrors((prev) => {
          const next = { ...prev };
          delete next[fieldKey];
          return next;
        });
      }
    }
  };

  const clearDraftIfUnchanged = (
    boothId: string,
    savedDraft: AdminBoothDraft,
  ) => {
    setDraftByBoothId((prev) => {
      if (prev[boothId] !== savedDraft) return prev;
      const next = { ...prev };
      delete next[boothId];
      return next;
    });
  };

  const handleSaveBooth = async () => {
    if (!activeBooth || !activeDraft) return;
    const errors = validateAdminBoothDraft(activeDraft);
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      onNotify?.({
        type: "error",
        message: "กรุณาตรวจสอบข้อมูลบูธที่กรอกให้ถูกต้องก่อนบันทึก",
      });
      return;
    }

    try {
      const trimmedImg = activeDraft.badgeImage.trim();
      await updateBoothMutation.mutateAsync({
        boothId: activeBooth.id,
        patch: {
          name: activeDraft.name.trim(),
          abbreviation: activeDraft.abbreviation.trim(),
          badgeImage: trimmedImg === "" ? null : trimmedImg,
          isActive: activeDraft.isActive,
        },
      });
      clearDraftIfUnchanged(activeBooth.id, activeDraft);
      setDrawerBoothId(null);
      onNotify?.({
        type: "success",
        message: `บันทึกข้อมูลบูธ #${activeBooth.number} (${activeDraft.abbreviation.trim()}) เรียบร้อยแล้ว`,
      });
    } catch (err) {
      onNotify?.({
        type: "error",
        message: getBadgeErrorMessage(err),
      });
    }
  };

  const handleConfirmRegenerate = async () => {
    if (!regenTarget) return;
    try {
      const res = await regenerateQrMutation.mutateAsync(regenTarget.id);
      setRegenTarget(null);
      setRegenConfirmText("");
      onNotify?.({
        type: "success",
        message: `สร้าง QR และรหัสใหม่สำหรับบูธ #${res.number} แล้ว (${formatManualCodeDisplay(res.manualCode)}) — กรุณาพิมพ์ป้ายใหม่ไปติดแทนใบเดิม`,
      });
    } catch (err) {
      onNotify?.({
        type: "error",
        message: getBadgeErrorMessage(err),
      });
    }
  };

  const handleDownloadBoothQr = async (booth: AdminBadgeBoothItem) => {
    setDownloadingBoothId(booth.id);
    try {
      const qrValue = buildBadgeScanQrUrl(booth.qrToken, qrBaseOrigin);
      const dataUrl = await generateBoothQrPngDataUrl(qrValue, 600);
      const safeSlug =
        booth.abbreviation.replace(/[^a-zA-Z0-9_-]+/g, "-") || "booth";
      const num = String(booth.number).padStart(2, "0");
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `lg26-badge-booth-${num}-${safeSlug}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      onNotify?.({
        type: "success",
        message: `ดาวน์โหลดไฟล์ QR ของบูธ #${booth.number} (${booth.abbreviation}) แล้ว`,
      });
    } catch {
      onNotify?.({
        type: "error",
        message: "ไม่สามารถสร้างไฟล์ PNG สำหรับดาวน์โหลดได้ กรุณาลองใหม่",
      });
    } finally {
      setDownloadingBoothId(null);
    }
  };

  const handleCopyManualCode = async (booth: AdminBadgeBoothItem) => {
    try {
      await navigator.clipboard.writeText(
        formatManualCodeDisplay(booth.manualCode),
      );
      setCopiedBoothId(booth.id);
      window.setTimeout(() => {
        setCopiedBoothId((prev) => (prev === booth.id ? null : prev));
      }, 1500);
    } catch {
      onNotify?.({
        type: "error",
        message: "ไม่สามารถคัดลอกรหัสได้ กรุณาคัดลอกด้วยตนเอง",
      });
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Booth Number",
      "Abbreviation",
      "Badge Name",
      "Manual Code",
      "Status",
      "Unique Scans",
    ];
    const rows = booths.map((b) => [
      b.number,
      b.abbreviation,
      b.name,
      formatManualCodeDisplay(b.manualCode),
      b.isActive ? "Active" : "Inactive",
      b.scanCount,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map(escapeCsvCell).join(","))
      .join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lg26-badges-summary.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify?.({
      type: "success",
      message: "ส่งออกไฟล์ CSV เรียบร้อยแล้ว",
    });
  };

  const regenConfirmMatches =
    regenTarget !== null &&
    regenConfirmText.trim().toLowerCase() ===
      regenTarget.abbreviation.trim().toLowerCase();

  // Compute max matrix cell for heatmap color scaling
  const maxMatrixCell = Math.max(
    1,
    ...(summaryQuery.data?.houses.flatMap((h) =>
      h.booths.map((b) => b.uniqueScans),
    ) ?? [1]),
  );
  const maxHouseTotal = Math.max(
    1,
    ...(summaryQuery.data?.houses.map((h) => h.totalUniqueScans) ?? [1]),
  );

  return (
    <section className="w-full space-y-5 text-[#081738] print:space-y-0">
      {/* ===== Top Page Header & Primary Actions ===== */}
      <div className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#081738]">
            {activeTab === "summary"
              ? "สถิติการเก็บเหรียญ"
              : activeTab === "print"
                ? "พิมพ์ QR ทั้ง 18 บูธ"
                : "เหรียญตรา · 18 บูธวิชาการ"}
          </h2>
          <p className="mt-1 text-sm text-[#64748b]">
            {activeTab === "summary"
              ? "จำนวนน้องที่ได้เหรียญ แยกบูธ × บ้าน (นับแบบไม่ซ้ำ 1 คน × 1 บูธ)"
              : activeTab === "print"
                ? "จัดหน้าพร้อมพิมพ์ A4 ตัดตามเส้นประ พร้อมรหัสสั้นใต้รูป QR ทุกบูธ"
                : "จัดการชื่อ ภาพเหรียญ และ QR ของแต่ละบูธ ตัวเลขนับแบบไม่ซ้ำ 1 คน × 1 บูธ"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={booths.length === 0}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#dcdad0] bg-white px-4 text-sm font-semibold text-[#1e293b] shadow-2xs transition hover:bg-[#faf9f2] disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>ส่งออก CSV</span>
          </button>

          {activeTab === "print" ? (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#444594] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#37387d]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>สั่งพิมพ์หน้านี้ (A4)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab("print")}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#444594] px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-[#37387d]"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>พิมพ์ QR ทั้ง 18 บูธ</span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-view Tabs */}
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab("manage")}
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition ${
            activeTab === "manage"
              ? "bg-[#081738] text-white shadow-2xs"
              : "border border-[#e5e3d8] bg-white text-[#475569] hover:bg-[#faf9f2]"
          }`}
        >
          <span>18 บูธวิชาการ</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("summary")}
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition ${
            activeTab === "summary"
              ? "bg-[#081738] text-white shadow-2xs"
              : "border border-[#e5e3d8] bg-white text-[#475569] hover:bg-[#faf9f2]"
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>สถิติการเก็บเหรียญ</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("print")}
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition ${
            activeTab === "print"
              ? "bg-[#081738] text-white shadow-2xs"
              : "border border-[#e5e3d8] bg-white text-[#475569] hover:bg-[#faf9f2]"
          }`}
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" />
          <span>พิมพ์ QR ทั้ง 18 บูธ</span>
        </button>
      </div>

      {/* Non-blocking background refetch warning */}
      {boothsQuery.error && booths.length > 0 && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 print:hidden"
        >
          <span>
            ไม่สามารถโหลดข้อมูลล่าสุดได้:{" "}
            {getBadgeErrorMessage(boothsQuery.error)}
          </span>
          <button
            type="button"
            onClick={() => void boothsQuery.refetch()}
            className="font-semibold underline"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* Initial loading / error */}
      {boothsQuery.isLoading && booths.length === 0 && (
        <div className="rounded-2xl border border-[#e5e3d8] bg-white p-10 text-center text-sm text-[#64748b]">
          กำลังโหลดข้อมูลบูธวิชาการทั้ง 18 บูธ…
        </div>
      )}

      {boothsQuery.error && booths.length === 0 && (
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-rose-700">
            {getBadgeErrorMessage(boothsQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => void boothsQuery.refetch()}
            className="mt-3 rounded-xl bg-[#444594] px-4 py-2 text-xs font-semibold text-white"
          >
            โหลดใหม่อีกครั้ง
          </button>
        </div>
      )}

      {/* ===== TAB 1: 18 Booths KPI + Data Table ===== */}
      {activeTab === "manage" && booths.length > 0 && (
        <div className="space-y-5 print:hidden">
          {/* 4 KPI Stat Cards */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#e5e3d8] bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-[#64748b]">
                เหรียญที่แจกไปแล้ว
              </p>
              <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-[#081738] tabular-nums">
                {totalScans.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-[#94a3b8]">
                นับแบบไม่ซ้ำ 1 คน × 1 บูธ
              </p>
            </div>

            <div className="rounded-2xl border border-[#e5e3d8] bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-[#64748b]">เฉลี่ยต่อบูธ</p>
              <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-[#081738] tabular-nums">
                {avgScansPerBooth.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-[#94a3b8]">
                สูงสุด {maxBoothScans.toLocaleString()} คน/บูธ
              </p>
            </div>

            <div className="rounded-2xl border border-[#e5e3d8] bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-[#64748b]">
                บูธที่เปิดรับ
              </p>
              <p className="mt-1.5 text-3xl font-extrabold tracking-tight text-[#081738] tabular-nums">
                {activeCount}{" "}
                <span className="text-xl font-bold text-[#94a3b8]">
                  / {booths.length}
                </span>
              </p>
              <p className="mt-1 truncate text-xs text-[#94a3b8]">
                {inactiveBooths.length > 0
                  ? `${inactiveBooths.map((b) => b.abbreviation).join(", ")} ปิดใช้งานอยู่`
                  : "เปิดรับสแกนครบทุกบูธ"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#e5e3d8] bg-white p-4 shadow-2xs">
              <p className="text-xs font-medium text-[#64748b]">
                บ้านนำอันดับ 1
              </p>
              <p className="mt-1.5 truncate text-2xl font-extrabold tracking-tight text-[#081738]">
                {leadingHouse ? leadingHouse.houseName : "-"}
              </p>
              <p className="mt-1 text-xs text-[#94a3b8]">
                {leadingHouse
                  ? `สะสม ${leadingHouse.totalUniqueScans.toLocaleString()} เหรียญ`
                  : "กำลังโหลดสถิติบ้าน"}
              </p>
            </div>
          </div>

          {/* Search + Filter Bar + Table Card */}
          <div className="overflow-hidden rounded-2xl border border-[#e5e3d8] bg-white shadow-2xs">
            <div className="flex flex-wrap items-center gap-2.5 border-b border-[#efede4] p-4">
              <div className="relative min-w-[220px] flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#94a3b8]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาบูธหรือรหัส"
                  className="h-10 w-full rounded-xl border border-[#e5e3d8] bg-[#faf9f2] pr-3 pl-10 text-sm text-[#081738] placeholder:text-[#94a3b8] focus:border-[#444594] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "all", label: `ทั้งหมด ${booths.length}` },
                    { id: "active", label: `เปิดรับ ${activeCount}` },
                    {
                      id: "inactive",
                      label: `ปิดใช้งาน ${inactiveBooths.length}`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`h-9 rounded-xl px-3.5 text-xs font-semibold transition ${
                      statusFilter === f.id
                        ? "bg-[#081738] text-white"
                        : "bg-[#f3f2eb] text-[#475569] hover:bg-[#e8e6dc]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#efede4] bg-[#faf9f4] text-xs font-semibold text-[#64748b]">
                    <th className="py-3 pr-3 pl-5">บูธ / เหรียญ</th>
                    <th className="px-3 py-3">รหัสสั้น</th>
                    <th className="px-3 py-3">สถานะ QR</th>
                    <th className="px-3 py-3">น้องที่ได้เหรียญ</th>
                    <th className="px-3 py-3">อัปเดตล่าสุด</th>
                    <th className="py-3 pr-5 pl-2 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1efe7]">
                  {filteredBooths.map((booth) => {
                    const barPct = Math.round(
                      (booth.scanCount / maxBoothScans) * 100,
                    );
                    const hasSafeImg =
                      booth.badgeImage &&
                      isSafeBadgeImageInput(booth.badgeImage);
                    return (
                      <tr
                        key={booth.id}
                        onClick={() => {
                          setDrawerBoothId(booth.id);
                          setValidationErrors({});
                        }}
                        className="cursor-pointer transition hover:bg-[#faf9f2]"
                      >
                        <td className="py-3.5 pr-3 pl-5">
                          <div className="flex items-center gap-3">
                            {hasSafeImg ? (
                              <img
                                src={booth.badgeImage!}
                                alt={booth.abbreviation}
                                className="h-10 w-10 shrink-0 rounded-full border border-[#e5e3d8] bg-[#fef2fc] object-cover"
                              />
                            ) : (
                              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#e1c3fd] bg-[#fef2fc] text-xs font-extrabold text-[#444594]">
                                {booth.abbreviation.slice(0, 3)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-bold text-[#081738]">
                                บูธ {booth.abbreviation}
                              </p>
                              <p className="truncate text-xs text-[#64748b]">
                                เหรียญ #{String(booth.number).padStart(2, "0")}{" "}
                                · {booth.name}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 font-mono text-sm font-bold tracking-wider text-[#081738]">
                          {formatManualCodeDisplay(booth.manualCode)}
                        </td>

                        <td className="px-3 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                              booth.isActive
                                ? "bg-[#e6f7ef] text-[#059669]"
                                : "bg-[#f1f5f9] text-[#64748b]"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                booth.isActive ? "bg-[#10b981]" : "bg-[#94a3b8]"
                              }`}
                            />
                            <span>
                              {booth.isActive ? "เปิดรับ" : "ปิดใช้งาน"}
                            </span>
                          </span>
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-[#ecebe4]">
                              <div
                                className="h-full rounded-full bg-[#444594]"
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                            <span className="text-xs font-bold text-[#081738] tabular-nums">
                              {booth.scanCount.toLocaleString()}
                            </span>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 text-xs text-[#64748b]">
                          {formatThaiUpdatedAt(booth.updatedAt)}
                        </td>

                        <td className="py-3.5 pr-5 pl-2 text-right">
                          <button
                            type="button"
                            aria-label={`จัดการบูธ ${booth.abbreviation}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setDrawerBoothId(booth.id);
                              setValidationErrors({});
                            }}
                            className="rounded-lg p-1.5 text-[#64748b] transition hover:bg-[#ecebe4] hover:text-[#081738]"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {filteredBooths.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-10 text-center text-sm text-[#64748b]"
                      >
                        ไม่พบบูธที่ตรงกับเงื่อนไขการค้นหา
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 2: Statistics Heatmap Matrix + House Totals ===== */}
      {activeTab === "summary" && (
        <div className="space-y-4 print:hidden">
          {summaryQuery.isLoading && !summaryQuery.data && (
            <div className="rounded-2xl border border-[#e5e3d8] bg-white p-10 text-center text-sm text-[#64748b]">
              กำลังโหลดสถิติการเก็บเหรียญ…
            </div>
          )}

          {summaryQuery.error && !summaryQuery.data && (
            <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
              <p className="text-sm text-rose-700">
                {getBadgeErrorMessage(summaryQuery.error)}
              </p>
              <button
                type="button"
                onClick={() => void summaryQuery.refetch()}
                className="mt-3 rounded-xl bg-[#444594] px-4 py-2 text-xs font-semibold text-white"
              >
                ลองใหม่
              </button>
            </div>
          )}

          {summaryQuery.data && (
            <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
              {/* Left: Heatmap Matrix Card */}
              <div className="overflow-x-auto rounded-2xl border border-[#e5e3d8] bg-white p-5 shadow-2xs">
                <table className="w-full min-w-[600px] border-separate border-spacing-1 text-xs">
                  <thead>
                    <tr className="text-[#64748b]">
                      <th className="py-1.5 pr-2 text-left font-semibold" />
                      {summaryQuery.data.houses.map((h) => (
                        <th
                          key={h.houseId}
                          className="px-1 py-1.5 text-center font-semibold"
                        >
                          {h.houseName}
                        </th>
                      ))}
                      <th className="py-1.5 pl-2 text-right font-bold text-[#081738]">
                        รวม
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryQuery.data.booths.map((booth) => (
                      <tr key={booth.boothId}>
                        <td className="py-1 pr-2 font-bold text-[#081738]">
                          {booth.abbreviation}
                        </td>
                        {(summaryQuery.data?.houses ?? []).map((house) => {
                          const cell = house.booths.find(
                            (b) => b.boothId === booth.boothId,
                          );
                          const val = cell?.uniqueScans ?? 0;
                          return (
                            <td key={house.houseId} className="p-0.5">
                              <div
                                className={`flex h-7 items-center justify-center rounded-md text-xs font-semibold tabular-nums ${getHeatmapCellStyle(val, maxMatrixCell)}`}
                              >
                                {val > 0 ? val : "–"}
                              </div>
                            </td>
                          );
                        })}
                        <td className="py-1 pl-2 text-right font-extrabold text-[#081738] tabular-nums">
                          {booth.uniqueScans.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <p className="mt-4 flex items-center gap-1.5 text-xs text-[#64748b]">
                  <span
                    aria-hidden="true"
                    className="inline-block h-3.5 w-6 rounded bg-[repeating-linear-gradient(-45deg,#f3f2eb,#f3f2eb_3px,#e8e6dc_3px,#e8e6dc_6px)]"
                  />
                  <span>
                    ช่องลายทาง = บ้านนั้นยังไม่ได้ไปบูธนี้ (ไม่ใช่ข้อผิดพลาด)
                  </span>
                </p>
              </div>

              {/* Right: House Totals + LG Wrap Callout */}
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#e5e3d8] bg-white p-5 shadow-2xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[#081738]">
                        ยอดรวมต่อบ้าน
                      </h3>
                      <p className="mt-0.5 text-xs text-[#64748b]">
                        ตัวเลขนี้ไปขึ้นสไลด์ LG Wrap &ldquo;ปลดล็อคไปถึง …
                        Badges&rdquo;
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void summaryQuery.refetch()}
                      aria-label="รีเฟรชสถิติ"
                      className="rounded-lg p-1.5 text-[#64748b] hover:bg-[#f3f2eb]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-4 space-y-3">
                    {summaryQuery.data.houses.map((house) => {
                      const isLeader =
                        leadingHouse !== null &&
                        house.houseId === leadingHouse.houseId &&
                        house.totalUniqueScans > 0;
                      const pct = Math.round(
                        (house.totalUniqueScans / maxHouseTotal) * 100,
                      );
                      return (
                        <div
                          key={house.houseId}
                          className="flex items-center gap-3 text-xs"
                        >
                          <span className="w-20 shrink-0 truncate font-semibold text-[#081738]">
                            {house.houseName}
                          </span>
                          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#efede4]">
                            <div
                              className={`h-full rounded-full ${
                                isLeader ? "bg-[#f9eb4c]" : "bg-[#444594]"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-10 shrink-0 text-right font-extrabold text-[#081738] tabular-nums">
                            {house.totalUniqueScans.toLocaleString()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Dark Navy Info Callout matching Image 4 */}
                <div className="rounded-2xl bg-[#0c1637] p-4 text-xs leading-relaxed text-[#feffed]">
                  <p>
                    <strong className="text-[#f9eb4c]">ไม่ให้ Gear</strong> ·
                    เหรียญนับเฉพาะใน LG Wrap
                  </p>
                  <p className="mt-1 text-[#b3cee9]">
                    บ้านมีคนไม่เท่ากัน ดูค่าเฉลี่ยต่อคนประกอบได้ในไฟล์ CSV
                    (ไม่แสดงชื่อน้อง)
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== TAB 3: Printable 18-QR A4 Sheet ===== */}
      {activeTab === "print" && booths.length > 0 && (
        <BadgeQrPrintSheet booths={booths} baseOrigin={qrBaseOrigin} />
      )}

      {/* ===== Right Slide-Over Booth Edit Drawer (Image 3) ===== */}
      {activeBooth && activeDraft && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-[#081738]/35 backdrop-blur-[1px] print:hidden"
          onClick={() => setDrawerBoothId(null)}
        >
          <aside
            aria-label={`แก้ไขบูธ ${activeBooth.abbreviation}`}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[460px] flex-col bg-white text-[#081738] shadow-2xl"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[#efede4] px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#e1c3fd] bg-[#fef2fc] text-xs font-extrabold text-[#444594]">
                  {activeBooth.abbreviation.slice(0, 3)}
                </span>
                <div>
                  <p className="text-xs font-medium text-[#64748b]">
                    เหรียญ #{String(activeBooth.number).padStart(2, "0")}
                  </p>
                  <h3 className="text-lg font-extrabold text-[#081738]">
                    บูธภาค {activeBooth.abbreviation}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                aria-label="ปิดหน้าต่างแก้ไข"
                onClick={() => setDrawerBoothId(null)}
                className="rounded-lg p-1.5 text-[#64748b] hover:bg-[#f3f2eb]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* QR Preview Box */}
              <div className="flex items-center gap-4 rounded-2xl border border-[#e5e3d8] bg-[#faf9f2] p-4">
                <div className="flex shrink-0 flex-col items-center">
                  <BoothQrCode
                    value={buildBadgeScanQrUrl(
                      activeBooth.qrToken,
                      qrBaseOrigin,
                    )}
                    label={`บูธ ${activeBooth.number} ${activeBooth.abbreviation}`}
                    size={104}
                    className="border border-[#e5e3d8]"
                  />
                  <div className="mt-1.5 flex items-center gap-1">
                    <span className="font-mono text-xs font-extrabold tracking-wider text-[#081738]">
                      {formatManualCodeDisplay(activeBooth.manualCode)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyManualCode(activeBooth)}
                      aria-label="คัดลอกรหัสสั้น"
                      className="rounded p-1 text-[#64748b] hover:bg-[#e8e6dc]"
                    >
                      {copiedBoothId === activeBooth.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f7ef] px-2.5 py-0.5 text-[11px] font-semibold text-[#059669]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                    QR ล่าสุด · ใช้งานอยู่
                  </span>
                  <p className="text-xs leading-relaxed text-[#64748b]">
                    อัปเดตล่าสุด {formatThaiUpdatedAt(activeBooth.updatedAt)}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerBoothId(null);
                        setActiveTab("print");
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#dcdad0] bg-white px-3 text-xs font-semibold text-[#1e293b] hover:bg-[#f3f2eb]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>พิมพ์ป้าย</span>
                    </button>
                    <button
                      type="button"
                      disabled={downloadingBoothId === activeBooth.id}
                      onClick={() => void handleDownloadBoothQr(activeBooth)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#dcdad0] bg-white px-3 text-xs font-semibold text-[#1e293b] hover:bg-[#f3f2eb] disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        {downloadingBoothId === activeBooth.id
                          ? "กำลังสร้าง…"
                          : "PNG"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Toggle Row */}
              <div className="flex items-center justify-between gap-4 rounded-xl border border-[#efede4] px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-[#081738]">
                    เปิดรับการสแกน
                  </p>
                  <p className="text-xs text-[#64748b]">
                    ปิดแล้วน้องจะเห็นหน้าบูธปิด เหรียญที่แจกไปแล้วไม่หาย
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={activeDraft.isActive}
                  aria-label="เปิดรับการสแกน"
                  onClick={() =>
                    updateDraftField(
                      activeBooth,
                      "isActive",
                      !activeDraft.isActive,
                    )
                  }
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${
                    activeDraft.isActive ? "bg-[#444594]" : "bg-[#cbd5e1]"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition ${
                      activeDraft.isActive ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              {/* Name & Abbreviation */}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#475569]">
                    ชื่อย่อภาควิชา
                  </span>
                  <input
                    type="text"
                    value={activeDraft.abbreviation}
                    onChange={(e) =>
                      updateDraftField(
                        activeBooth,
                        "abbreviation",
                        e.target.value,
                      )
                    }
                    className="h-10 rounded-xl border border-[#dcdad0] bg-white px-3 text-sm text-[#081738] focus:border-[#444594] focus:outline-none"
                  />
                  {validationErrors.abbreviation && (
                    <span className="text-xs text-rose-600">
                      {validationErrors.abbreviation}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#475569]">
                    ชื่อเหรียญ
                  </span>
                  <input
                    type="text"
                    value={activeDraft.name}
                    onChange={(e) =>
                      updateDraftField(activeBooth, "name", e.target.value)
                    }
                    className="h-10 rounded-xl border border-[#dcdad0] bg-white px-3 text-sm text-[#081738] focus:border-[#444594] focus:outline-none"
                  />
                  {validationErrors.name && (
                    <span className="text-xs text-rose-600">
                      {validationErrors.name}
                    </span>
                  )}
                </label>
              </div>

              {/* Badge Image Input & Safe Preview */}
              <div className="space-y-2">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-[#475569]">
                    ภาพเหรียญ (`/images/badges/...` หรือ `https://...`,
                    เว้นว่างได้)
                  </span>
                  <input
                    type="text"
                    value={activeDraft.badgeImage}
                    onChange={(e) =>
                      updateDraftField(
                        activeBooth,
                        "badgeImage",
                        e.target.value,
                      )
                    }
                    placeholder="/images/badges/booth-01.png"
                    className="h-10 rounded-xl border border-[#dcdad0] bg-white px-3 text-sm text-[#081738] placeholder:text-[#94a3b8] focus:border-[#444594] focus:outline-none"
                  />
                  {validationErrors.badgeImage && (
                    <span className="text-xs text-rose-600">
                      {validationErrors.badgeImage}
                    </span>
                  )}
                </label>

                {activeDraft.badgeImage.trim() &&
                  isSafeBadgeImageInput(activeDraft.badgeImage.trim()) && (
                    <div className="flex items-center gap-3 rounded-xl border border-[#efede4] bg-[#faf9f2] p-3">
                      {failedPreviewSrc === activeDraft.badgeImage.trim() ? (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-amber-300 bg-amber-50 text-amber-600">
                          <ImageOff className="h-5 w-5" />
                        </div>
                      ) : (
                        <img
                          src={activeDraft.badgeImage.trim()}
                          alt={activeDraft.abbreviation}
                          onError={() =>
                            setFailedPreviewSrc(activeDraft.badgeImage.trim())
                          }
                          className="h-11 w-11 shrink-0 rounded-full border border-[#dcdad0] object-cover"
                        />
                      )}
                      <span className="text-xs text-[#64748b]">
                        {failedPreviewSrc === activeDraft.badgeImage.trim()
                          ? "ยังโหลดรูปจาก path นี้ไม่ได้ (อาจยังไม่ได้อัปโหลดไฟล์) แต่บันทึกไว้ล่วงหน้าได้"
                          : "ตัวอย่างรูปเหรียญตราที่จะแสดงให้น้องเห็น"}
                      </span>
                    </div>
                  )}
              </div>

              {/* Per-house Mini Bar Breakdown for This Booth */}
              {summaryHouses.length > 0 && (
                <div className="space-y-2 border-t border-[#efede4] pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#081738]">
                      น้องที่ได้เหรียญนี้ แยกตามบ้าน
                    </span>
                    <span className="font-semibold text-[#64748b]">
                      รวม {activeBooth.scanCount.toLocaleString()} คน
                    </span>
                  </div>
                  <div className="grid grid-cols-8 gap-1.5 pt-1">
                    {summaryHouses.map((house, idx) => {
                      const val =
                        house.booths.find((b) => b.boothId === activeBooth.id)
                          ?.uniqueScans ?? 0;
                      const hPct = Math.max(
                        12,
                        Math.round((val / maxMatrixCell) * 100),
                      );
                      return (
                        <div
                          key={house.houseId}
                          className="flex flex-col items-center gap-1 rounded-lg bg-[#faf9f2] px-1 py-2"
                        >
                          <div className="flex h-10 w-3.5 items-end overflow-hidden rounded bg-[#ecebe4]">
                            <div
                              className="w-full rounded-t bg-[#444594]"
                              style={{ height: `${hPct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-bold text-[#081738] tabular-nums">
                            {val}
                          </span>
                          <span className="truncate text-[9px] text-[#64748b]">
                            บ.{idx + 1}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="flex items-center justify-between gap-3 border-t border-[#efede4] px-6 py-4">
              <button
                type="button"
                disabled={regenerateQrMutation.isPending}
                onClick={() => {
                  setRegenConfirmText("");
                  setRegenTarget(activeBooth);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 text-xs font-semibold text-[#dc2645] transition hover:bg-rose-50 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>สร้าง QR ใหม่</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerBoothId(null)}
                  className="inline-flex h-10 items-center rounded-xl border border-[#dcdad0] bg-white px-4 text-sm font-semibold text-[#475569] hover:bg-[#faf9f2]"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  disabled={updateBoothMutation.isPending}
                  onClick={() => void handleSaveBooth()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#444594] px-5 text-sm font-semibold text-white transition hover:bg-[#37387d] disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  <span>
                    {updateBoothMutation.isPending ? "กำลังบันทึก…" : "บันทึก"}
                  </span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ===== Regenerate QR Confirmation Dialog with Typed Confirmation (Image 5) ===== */}
      {regenTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#081738]/55 p-4 backdrop-blur-[1px] print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="regen-qr-title"
          aria-describedby="regen-qr-desc"
        >
          <div
            ref={regenDialogRef}
            tabIndex={-1}
            className="w-full max-w-md rounded-2xl bg-white p-6 text-[#081738] shadow-2xl focus:outline-none"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-[#dc2645]">
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
            </span>

            <h3 id="regen-qr-title" className="mt-4 text-lg font-extrabold">
              สร้าง QR ใหม่ให้บูธ {regenTarget.abbreviation}?
            </h3>

            <ul
              id="regen-qr-desc"
              className="mt-3 space-y-2 text-sm text-[#475569]"
            >
              <li className="flex items-start gap-2.5">
                <X
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2645]"
                  aria-hidden="true"
                />
                <span>
                  QR และรหัส{" "}
                  <strong className="font-mono text-[#081738]">
                    {formatManualCodeDisplay(regenTarget.manualCode)}
                  </strong>{" "}
                  ใช้ไม่ได้ทันที น้องที่สแกนป้ายเดิมจะไม่สามารถรับเหรียญได้
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Check
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]"
                  aria-hidden="true"
                />
                <span>
                  เหรียญที่น้อง {regenTarget.scanCount.toLocaleString()}{" "}
                  คนเก็บไปแล้ว อยู่ครบ ไม่ถูกลบ
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Printer
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#444594]"
                  aria-hidden="true"
                />
                <span>
                  ต้องพิมพ์ป้ายใหม่ไปเปลี่ยนที่บูธ ปุ่มพิมพ์และดาวน์โหลด PNG
                  จะพร้อมใช้งานทันทีหลังสร้างเสร็จ
                </span>
              </li>
            </ul>

            <label className="mt-4 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-[#475569]">
                พิมพ์{" "}
                <strong className="font-mono text-[#081738]">
                  {regenTarget.abbreviation}
                </strong>{" "}
                เพื่อยืนยัน
              </span>
              <input
                type="text"
                value={regenConfirmText}
                onChange={(e) => setRegenConfirmText(e.target.value)}
                placeholder={regenTarget.abbreviation}
                className="h-10 rounded-xl border border-[#444594]/50 px-3.5 text-sm font-medium text-[#081738] focus:border-[#444594] focus:outline-none"
              />
            </label>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={regenerateQrMutation.isPending}
                onClick={() => {
                  setRegenTarget(null);
                  setRegenConfirmText("");
                }}
                className="h-10 rounded-xl border border-[#dcdad0] bg-white px-4 text-sm font-semibold text-[#475569] hover:bg-[#faf9f2] disabled:opacity-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={
                  !regenConfirmMatches || regenerateQrMutation.isPending
                }
                onClick={() => void handleConfirmRegenerate()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#dc2645] px-4 text-sm font-semibold text-white transition hover:bg-[#be1d39] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>
                  {regenerateQrMutation.isPending
                    ? "กำลังสร้างใหม่…"
                    : "สร้าง QR ใหม่"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
