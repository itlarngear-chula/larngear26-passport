/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Check,
  Copy,
  Download,
  ImageOff,
  Printer,
  QrCode,
  RefreshCw,
  Save,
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
  formatManualCodeDisplay,
  isSafeBadgeImageInput,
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
  /** Callback prop so `[07]`'s dashboard toast system can be plugged in. */
  onNotify?: (notice: AdminBadgeNotification) => void;
}

type AdminBadgeTab = "booths" | "print" | "summary";

function toDraft(booth: AdminBadgeBoothItem): AdminBoothDraft {
  return {
    name: booth.name,
    abbreviation: booth.abbreviation,
    badgeImage: booth.badgeImage ?? "",
    isActive: booth.isActive,
  };
}

/**
 * Mountable Admin Badge & QR Management Panel (IT-10-FE-03 / IT-225).
 * Contains no route, sidebar, or toast provider so `[07]` can mount it directly.
 */
export function AdminBadgePanel({ onNotify }: AdminBadgePanelProps) {
  const boothsQuery = useAdminBadgeBooths();
  const summaryQuery = useAdminBadgeSummary();
  const updateBoothMutation = useAdminUpdateBooth();
  const regenerateQrMutation = useAdminRegenerateQr();

  const [activeTab, setActiveTab] = useState<AdminBadgeTab>("booths");
  const [selectedBoothId, setSelectedBoothId] = useState<string>("");
  const [draftByBoothId, setDraftByBoothId] = useState<
    Record<string, AdminBoothDraft>
  >({});
  const [validationErrors, setValidationErrors] =
    useState<AdminBoothValidationErrors>({});
  const [regenTarget, setRegenTarget] = useState<AdminBadgeBoothItem | null>(
    null,
  );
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
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [regenTarget, regenerateQrMutation.isPending]);

  const notify = (type: "success" | "error", message: string) => {
    onNotify?.({ type, message });
  };

  if (boothsQuery.isLoading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#0d193b] p-6 text-[#feffed]">
        กำลังโหลดข้อมูลบูธวิชาการทั้ง 18 บูธ…
      </div>
    );
  }

  if (!boothsQuery.data) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-6 text-[#feffed]">
        <p className="text-base font-semibold">โหลดข้อมูลบูธไม่สำเร็จ</p>
        <p className="mt-1 text-sm opacity-80">
          {getBadgeErrorMessage(boothsQuery.error)}
        </p>
        <button
          type="button"
          onClick={() => void boothsQuery.refetch()}
          className="mt-4 rounded-xl bg-white/15 px-4 py-2 text-sm font-medium hover:bg-white/25"
        >
          ลองใหม่อีกครั้ง
        </button>
      </div>
    );
  }

  const booths = [...boothsQuery.data.booths].sort(
    (a, b) => a.number - b.number,
  );
  const activeBooth =
    booths.find((b) => b.id === selectedBoothId) ?? booths[0] ?? null;

  const activeDraft: AdminBoothDraft | null = activeBooth
    ? (draftByBoothId[activeBooth.id] ?? toDraft(activeBooth))
    : null;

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
    const draftToSave = activeDraft;
    const errors = validateAdminBoothDraft(draftToSave);
    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) {
      notify("error", "กรุณาตรวจสอบข้อมูลบูธให้ถูกต้องก่อนบันทึก");
      return;
    }

    try {
      await updateBoothMutation.mutateAsync({
        boothId: activeBooth.id,
        patch: {
          name: draftToSave.name.trim(),
          abbreviation: draftToSave.abbreviation.trim(),
          badgeImage: draftToSave.badgeImage.trim() || null,
          isActive: draftToSave.isActive,
        },
      });
      clearDraftIfUnchanged(activeBooth.id, draftToSave);
      notify(
        "success",
        `บันทึกข้อมูลบูธ #${activeBooth.number} (${draftToSave.abbreviation.trim()}) เรียบร้อยแล้ว`,
      );
    } catch (err) {
      notify("error", getBadgeErrorMessage(err));
    }
  };

  const handleConfirmRegenerate = async () => {
    if (!regenTarget) return;
    try {
      const res = await regenerateQrMutation.mutateAsync(regenTarget.id);
      setRegenTarget(null);
      notify(
        "success",
        `สร้าง QR และรหัสใหม่ของบูธ #${res.number} (${formatManualCodeDisplay(res.manualCode)}) เรียบร้อยแล้ว`,
      );
    } catch (err) {
      notify("error", getBadgeErrorMessage(err));
    }
  };

  const handleDownloadBoothQr = async (booth: AdminBadgeBoothItem) => {
    setDownloadingBoothId(booth.id);
    try {
      const dataUrl = await generateBoothQrPngDataUrl(booth.qrToken, 600);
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
      await navigator.clipboard.writeText(booth.manualCode);
      setCopiedBoothId(booth.id);
      notify("success", `คัดลอกรหัสบูธ #${booth.number} แล้ว`);
      window.setTimeout(() => {
        setCopiedBoothId((prev) => (prev === booth.id ? null : prev));
      }, 2000);
    } catch {
      notify("error", "ไม่สามารถคัดลอกรหัสไปยังคลิปบอร์ดได้");
    }
  };

  return (
    <section className="space-y-5 text-[#feffed]">
      {/* Header & Tab Switcher (hidden when printing) */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d193b] p-5 print:hidden">
        <div>
          <h2 className="text-xl font-bold">
            จัดการเหรียญตรา &amp; QR 18 บูธวิชาการ
          </h2>
          <p className="mt-0.5 text-sm text-[#feffed]/70">
            แก้ไขชื่อ/รูปเหรียญ, เปิด-ปิดบูธ, สร้าง QR ใหม่, พิมพ์ป้าย QR ทั้ง
            18 บูธ และดูยอดสแกนรายบ้าน
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("booths")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "booths"
                ? "bg-[#dbbcf5] text-[#081738]"
                : "border border-white/15 bg-white/5 text-[#feffed] hover:bg-white/10"
            }`}
          >
            <QrCode className="h-4 w-4" />
            <span>จัดการ 18 บูธ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("print")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "print"
                ? "bg-[#dbbcf5] text-[#081738]"
                : "border border-white/15 bg-white/5 text-[#feffed] hover:bg-white/10"
            }`}
          >
            <Printer className="h-4 w-4" />
            <span>พิมพ์ QR 18 บูธ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("summary")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "summary"
                ? "bg-[#dbbcf5] text-[#081738]"
                : "border border-white/15 bg-white/5 text-[#feffed] hover:bg-white/10"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>สถิติยอดสแกน</span>
          </button>
        </div>
      </div>

      {/* ===== TAB 1: Manage 18 Booths & QR ===== */}
      {activeTab === "booths" && (
        <div className="grid gap-6 lg:grid-cols-[310px_1fr] print:hidden">
          {/* Booth List */}
          <aside className="max-h-[720px] space-y-1.5 overflow-y-auto rounded-2xl border border-white/10 bg-[#0d193b] p-4">
            <h3 className="px-2 pb-1 text-sm font-semibold text-[#feffed]/80">
              รายชื่อบูธ ({booths.length})
            </h3>
            {booths.map((booth) => {
              const selected = booth.id === activeBooth?.id;
              return (
                <button
                  key={booth.id}
                  type="button"
                  onClick={() => {
                    setSelectedBoothId(booth.id);
                    setValidationErrors({});
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                    selected
                      ? "border-[#dbbcf5] bg-white/10"
                      : "border-transparent bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                        #{booth.number}
                      </span>
                      <span className="truncate text-sm font-semibold">
                        {booth.abbreviation}
                      </span>
                      {!booth.isActive && (
                        <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                          ปิด
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#feffed]/65">
                      {booth.name}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#dbbcf5]/15 px-2.5 py-0.5 text-xs font-semibold text-[#dbbcf5]">
                    {booth.scanCount}
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Selected Booth Editor + QR View */}
          {activeBooth && activeDraft && (
            <div className="space-y-5 rounded-2xl border border-white/10 bg-[#0d193b] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[#dbbcf5]/20 px-2 py-0.5 font-mono text-xs font-bold text-[#dbbcf5]">
                      บูธ #{activeBooth.number}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        activeBooth.isActive
                          ? "bg-emerald-400/20 text-emerald-200"
                          : "bg-rose-400/20 text-rose-200"
                      }`}
                    >
                      {activeBooth.isActive ? "เปิดใช้งาน" : "ปิดใช้งาน"}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-lg font-bold">
                    {activeBooth.name} ({activeBooth.abbreviation})
                  </h3>
                  <p className="text-xs text-[#feffed]/65">
                    ยอดสแกนสะสม: {activeBooth.scanCount.toLocaleString()} ครั้ง
                  </p>
                </div>

                <button
                  type="button"
                  disabled={updateBoothMutation.isPending}
                  onClick={() => void handleSaveBooth()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#dbbcf5] px-4 py-2.5 text-sm font-semibold text-[#081738] transition hover:opacity-90 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  <span>
                    {updateBoothMutation.isPending
                      ? "กำลังบันทึก…"
                      : "บันทึกการแก้ไข"}
                  </span>
                </button>
              </div>

              <div className="grid gap-6 xl:grid-cols-[1fr_260px]">
                {/* Edit Form */}
                <div className="space-y-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[#feffed]/80">
                      ชื่อบูธ / ชื่อเหรียญตรา
                    </span>
                    <input
                      type="text"
                      value={activeDraft.name}
                      onChange={(e) =>
                        updateDraftField(activeBooth, "name", e.target.value)
                      }
                      className="rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-sm text-[#feffed] focus:border-[#dbbcf5] focus:outline-none"
                    />
                    {validationErrors.name && (
                      <span className="text-xs text-rose-300">
                        {validationErrors.name}
                      </span>
                    )}
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[#feffed]/80">
                      ชื่อย่อภาควิชา (เช่น CP&amp;CEDT, ICE, EE)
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
                      className="w-56 rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-sm text-[#feffed] focus:border-[#dbbcf5] focus:outline-none"
                    />
                    {validationErrors.abbreviation && (
                      <span className="text-xs text-rose-300">
                        {validationErrors.abbreviation}
                      </span>
                    )}
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-[#feffed]/80">
                      ลิงก์รูปเหรียญตรา (path `/images/badges/...` หรือ
                      `https://...`, เว้นว่างได้)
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
                      className="rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-sm text-[#feffed] placeholder:text-white/30 focus:border-[#dbbcf5] focus:outline-none"
                    />
                    {validationErrors.badgeImage && (
                      <span className="text-xs text-rose-300">
                        {validationErrors.badgeImage}
                      </span>
                    )}
                  </label>

                  {activeDraft.badgeImage.trim() &&
                    isSafeBadgeImageInput(activeDraft.badgeImage.trim()) && (
                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
                        {failedPreviewSrc === activeDraft.badgeImage.trim() ? (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-amber-300/40 bg-amber-500/15 text-amber-200">
                            <ImageOff className="h-5 w-5" />
                          </div>
                        ) : (
                          <img
                            src={activeDraft.badgeImage.trim()}
                            alt={activeDraft.abbreviation}
                            onError={() =>
                              setFailedPreviewSrc(activeDraft.badgeImage.trim())
                            }
                            className="h-12 w-12 shrink-0 rounded-full border border-[#dbbcf5]/50 object-cover"
                          />
                        )}
                        <span className="text-xs text-[#feffed]/75">
                          {failedPreviewSrc === activeDraft.badgeImage.trim()
                            ? "ยังโหลดรูปจาก path นี้ไม่ได้ (อาจยังไม่ได้อัปโหลดไฟล์) แต่สามารถบันทึก path ไว้ล่วงหน้าได้"
                            : "ตัวอย่างรูปเหรียญตราที่จะแสดงให้น้องเห็น"}
                        </span>
                      </div>
                    )}

                  <label className="flex items-center gap-2.5 pt-1 text-sm">
                    <input
                      type="checkbox"
                      checked={activeDraft.isActive}
                      onChange={(e) =>
                        updateDraftField(
                          activeBooth,
                          "isActive",
                          e.target.checked,
                        )
                      }
                      className="h-4 w-4 rounded accent-[#dbbcf5]"
                    />
                    <span>เปิดให้สแกนเก็บเหรียญตรา (Active)</span>
                  </label>
                </div>

                {/* Per-booth QR & Manual Code Card */}
                <div className="flex flex-col items-center rounded-2xl border border-[#dbbcf5]/25 bg-[#141d4b] p-4 text-center">
                  <p className="text-xs font-semibold text-[#dbbcf5]">
                    QR Code ประจำบูธ #{activeBooth.number}
                  </p>
                  <div className="mt-3">
                    <BoothQrCode
                      value={activeBooth.qrToken}
                      label={`บูธ ${activeBooth.number} ${activeBooth.abbreviation}`}
                      size={180}
                    />
                  </div>

                  <p className="mt-3 text-[11px] text-[#feffed]/65">
                    รหัสสั้น 8 หลัก (Manual Code)
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="font-mono text-lg font-bold tracking-[0.18em] text-[#feffed]">
                      {formatManualCodeDisplay(activeBooth.manualCode)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyManualCode(activeBooth)}
                      aria-label="คัดลอกรหัสสั้น"
                      className="rounded-lg bg-white/10 p-1.5 text-[#feffed] transition hover:bg-white/20"
                    >
                      {copiedBoothId === activeBooth.id ? (
                        <Check className="h-4 w-4 text-emerald-300" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <div className="mt-4 flex w-full flex-col gap-2">
                    <button
                      type="button"
                      disabled={downloadingBoothId === activeBooth.id}
                      onClick={() => void handleDownloadBoothQr(activeBooth)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#dbbcf5]/35 bg-[#dbbcf5]/15 px-3 py-2 text-xs font-semibold text-[#dbbcf5] transition hover:bg-[#dbbcf5]/25 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        {downloadingBoothId === activeBooth.id
                          ? "กำลังสร้างไฟล์…"
                          : "ดาวน์โหลด QR (PNG)"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={regenerateQrMutation.isPending}
                      onClick={() => setRegenTarget(activeBooth)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>สร้าง QR &amp; รหัสใหม่</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== TAB 2: Print All 18 QR Codes ===== */}
      {activeTab === "print" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d193b] p-4 print:hidden">
            <p className="text-sm text-[#feffed]/80">
              แสดง QR Code ทั้งหมด {booths.length} บูธพร้อมรหัส 8 หลักใต้รูป
              จัดหน้าพร้อมพิมพ์ลงกระดาษ A4
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#dbbcf5] px-4 py-2.5 text-sm font-semibold text-[#081738] transition hover:opacity-90"
            >
              <Printer className="h-4 w-4" />
              <span>พิมพ์ QR ทั้ง 18 บูธ</span>
            </button>
          </div>

          <BadgeQrPrintSheet booths={booths} />
        </div>
      )}

      {/* ===== TAB 3: Per-House & Per-Booth Scan Summary ===== */}
      {activeTab === "summary" && (
        <div className="space-y-5 print:hidden">
          {summaryQuery.isLoading ? (
            <div className="rounded-2xl border border-white/10 bg-[#0d193b] p-6">
              กำลังโหลดสถิติยอดสแกน…
            </div>
          ) : !summaryQuery.data ? (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-6">
              <p className="font-semibold">โหลดสถิติยอดสแกนไม่สำเร็จ</p>
              <p className="mt-1 text-sm opacity-80">
                {getBadgeErrorMessage(summaryQuery.error)}
              </p>
              <button
                type="button"
                onClick={() => void summaryQuery.refetch()}
                className="mt-3 rounded-xl bg-white/15 px-4 py-2 text-sm font-medium hover:bg-white/25"
              >
                ลองใหม่อีกครั้ง
              </button>
            </div>
          ) : (
            <>
              {/* House Totals Overview (8 Houses, counts only, zero camper PII) */}
              <div className="rounded-2xl border border-white/10 bg-[#0d193b] p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-base font-bold">
                    ยอดสแกนสะสมแยกตามบ้าน (8 บ้าน)
                  </h3>
                  <span className="text-sm font-semibold text-[#dbbcf5]">
                    รวมทั้งค่าย:{" "}
                    {summaryQuery.data.totalUniqueScans.toLocaleString()} ครั้ง
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {summaryQuery.data.houses.map((house) => (
                    <div
                      key={house.houseId}
                      className="rounded-xl border border-white/10 bg-white/5 p-3.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: house.color ?? "#dbbcf5" }}
                        />
                        <span className="truncate text-sm font-semibold">
                          บ้าน{house.houseName}
                        </span>
                      </div>
                      <p className="mt-2 text-2xl font-bold text-[#feffed]">
                        {house.totalUniqueScans.toLocaleString()}
                      </p>
                      <p className="text-[11px] text-[#feffed]/60">
                        unique scans
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Per-Booth x Per-House Matrix Table */}
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0d193b] p-5">
                <h3 className="text-base font-bold">
                  ตารางยอดสแกนแยกตามบูธและบ้าน (ไม่แสดงชื่อน้อง)
                </h3>
                <table className="mt-4 w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/15 text-[#feffed]/70">
                      <th className="py-2 pr-3 font-semibold">บูธ</th>
                      {summaryQuery.data.houses.map((h) => (
                        <th
                          key={h.houseId}
                          className="px-2 py-2 text-center font-semibold"
                        >
                          {h.houseName}
                        </th>
                      ))}
                      <th className="py-2 pl-3 text-right font-semibold text-[#dbbcf5]">
                        รวม
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {summaryQuery.data.booths.map((booth) => (
                      <tr key={booth.boothId} className="hover:bg-white/5">
                        <td className="py-2.5 pr-3 font-medium">
                          <span className="mr-1.5 font-mono text-[#dbbcf5]">
                            #{booth.number}
                          </span>
                          <span>{booth.abbreviation}</span>
                        </td>
                        {(summaryQuery.data?.houses ?? []).map((house) => {
                          const cell = house.booths.find(
                            (b) => b.boothId === booth.boothId,
                          );
                          return (
                            <td
                              key={house.houseId}
                              className="px-2 py-2.5 text-center text-[#feffed]/85 tabular-nums"
                            >
                              {cell?.uniqueScans ?? 0}
                            </td>
                          );
                        })}
                        <td className="py-2.5 pl-3 text-right font-bold text-[#dbbcf5] tabular-nums">
                          {booth.uniqueScans.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* ===== Regenerate QR Confirmation Dialog ===== */}
      {regenTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="regen-qr-title"
          aria-describedby="regen-qr-desc"
        >
          <div
            ref={regenDialogRef}
            tabIndex={-1}
            className="w-full max-w-md rounded-2xl border border-rose-400/35 bg-[#0d193b] p-6 text-[#feffed] shadow-2xl focus:outline-none"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-500/20 text-rose-300">
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div>
                <h3 id="regen-qr-title" className="text-lg font-bold">
                  ยืนยันสร้าง QR และรหัสใหม่ให้บูธ #{regenTarget.number}?
                </h3>
                <p
                  id="regen-qr-desc"
                  className="mt-2 text-sm leading-relaxed text-[#feffed]/80"
                >
                  <strong>
                    ทั้ง QR Code เดิม และรหัสสั้นเดิม (
                    {formatManualCodeDisplay(regenTarget.manualCode)})
                    จะใช้งานไม่ได้ทันที
                  </strong>{" "}
                  และต้องพิมพ์ใบใหม่ไปติดที่บูธแทน
                  (เหรียญตราที่น้องเก็บไปแล้วจะยังคงอยู่เหมือนเดิม)
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={regenerateQrMutation.isPending}
                onClick={() => setRegenTarget(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-[#feffed] hover:bg-white/10 disabled:opacity-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={regenerateQrMutation.isPending}
                onClick={() => void handleConfirmRegenerate()}
                className="rounded-xl bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
              >
                {regenerateQrMutation.isPending
                  ? "กำลังสร้างใหม่…"
                  : "ยืนยันสร้างใหม่"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
