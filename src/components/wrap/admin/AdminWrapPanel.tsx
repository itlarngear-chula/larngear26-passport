"use client";

import { useMemo, useState } from "react";
import { WRAP_SLIDE_REGISTRY } from "@/components/wrap/registry";
import { resolveWrapHouseTheme } from "@/components/wrap/theme/wrap-themes";
import { WrapViewer } from "@/components/wrap/viewer/WrapViewer";
import {
  useAdminGenerateWrap,
  useAdminHouseWrap,
  useAdminPublishWrap,
  useAdminUnpublishWrap,
  useAdminUpdateSnapshot,
  useAdminUpdateWrapSettings,
  useAdminWrapList,
} from "@/hooks/useAdminWrap";
import {
  getWrapErrorMessage,
  isKnownWrapSlide,
  type AdminWrapHouseSummary,
  type WrapSlide,
} from "@/types/wrap";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  markOverriddenField,
  validateAdminSlides,
  type SlideValidationErrors,
} from "./wrap-admin-validation";

export interface AdminWrapNotification {
  type: "success" | "error";
  message: string;
}

export interface AdminWrapPanelProps {
  /** Callback prop so `[07]`'s dashboard toast system can be plugged in. */
  onNotify?: (notice: AdminWrapNotification) => void;
}

type ConfirmAction =
  | { kind: "publish_one"; snapshotId: string; houseName: string }
  | { kind: "unpublish_one"; snapshotId: string; houseName: string }
  | {
      kind: "publish_all";
      targets: Array<{ snapshotId: string; houseName: string }>;
    }
  | {
      kind: "generate_overwrite";
      houseId: string | "all";
      affectedHouseNames: Array<string>;
    };

function houseStatusLabel(summary: AdminWrapHouseSummary): {
  label: string;
  tone: string;
} {
  if (summary.publishedSnapshot && summary.draftSnapshot) {
    return {
      label: `Published v${summary.publishedSnapshot.version} + Draft v${summary.draftSnapshot.version}`,
      tone: "bg-amber-400/20 text-amber-200",
    };
  }
  if (summary.publishedSnapshot) {
    return {
      label: `Published v${summary.publishedSnapshot.version}`,
      tone: "bg-emerald-400/20 text-emerald-200",
    };
  }
  if (summary.draftSnapshot) {
    return {
      label: `Draft v${summary.draftSnapshot.version}`,
      tone: "bg-sky-400/20 text-sky-200",
    };
  }
  return {
    label: "Not generated",
    tone: "bg-white/10 text-white/60",
  };
}

function parseNullableIntInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isNaN(parsed) ? -1 : parsed;
}

/**
 * Mountable Admin Wrap management panel (IT-04-FE-05 / IT-207).
 * Contains no route, sidebar, or toast provider so `[07]` can mount it directly.
 */
export function AdminWrapPanel({ onNotify }: AdminWrapPanelProps) {
  const listQuery = useAdminWrapList();
  const houses = useMemo(
    () => listQuery.data?.houses ?? [],
    [listQuery.data?.houses],
  );

  const [selectedHouseId, setSelectedHouseId] = useState<string>("");
  const activeHouseId = selectedHouseId || houses[0]?.house.id || "";

  const detailQuery = useAdminHouseWrap(activeHouseId);
  const generateMutation = useAdminGenerateWrap();
  const updateSnapshotMutation = useAdminUpdateSnapshot();
  const publishMutation = useAdminPublishWrap();
  const unpublishMutation = useAdminUnpublishWrap();
  const settingsMutation = useAdminUpdateWrapSettings();

  // Draft editor state keyed by snapshot ID so switching houses resets cleanly without useEffect
  const activeDraft = detailQuery.data?.draft ?? null;
  const activePublished = detailQuery.data?.published ?? null;
  const displayedSnapshot = activeDraft ?? activePublished;
  const isEditingDraft = Boolean(activeDraft);

  const [editedBySnapshotId, setEditedBySnapshotId] = useState<
    Record<string, Array<WrapSlide>>
  >({});
  const [validationErrors, setValidationErrors] =
    useState<SlideValidationErrors>({});
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(
    null,
  );
  const [opensAtDraft, setOpensAtDraft] = useState<string | null>(null);

  const currentSlides = displayedSnapshot
    ? (editedBySnapshotId[displayedSnapshot.id] ?? displayedSnapshot.slides)
    : [];

  const activeHouseSummary =
    detailQuery.data?.house ??
    houses.find((h) => h.house.id === activeHouseId)?.house ??
    null;

  const activeTheme = resolveWrapHouseTheme(
    activeHouseSummary?.themeKey,
    activeHouseSummary?.name,
  );

  const notify = (type: "success" | "error", message: string) => {
    onNotify?.({ type, message });
  };

  const updateSlideAt = (
    index: number,
    updater: (slide: WrapSlide) => WrapSlide,
  ) => {
    if (!activeDraft) return;
    const base = editedBySnapshotId[activeDraft.id] ?? activeDraft.slides;
    const next = base.map((s, idx) => (idx === index ? updater(s) : s));
    setEditedBySnapshotId((prev) => ({ ...prev, [activeDraft.id]: next }));
  };

  const clearEditedSnapshot = (
    snapshotId: string,
    expectedSlides?: Array<WrapSlide>,
  ) => {
    setEditedBySnapshotId((prev) => {
      if (!(snapshotId in prev)) return prev;
      if (expectedSlides && prev[snapshotId] !== expectedSlides) {
        return prev;
      }
      const next = { ...prev };
      delete next[snapshotId];
      return next;
    });
  };

  const handleSaveDraft = async () => {
    if (!activeDraft) return;
    const slidesToSave = currentSlides;
    const errors = validateAdminSlides(slidesToSave);
    setValidationErrors(errors);
    if (Object.keys(errors).length > 0) {
      notify("error", "กรุณาตรวจสอบค่าที่กรอกให้ถูกต้องก่อนบันทึก");
      return;
    }

    try {
      const saved = await updateSnapshotMutation.mutateAsync({
        snapshotId: activeDraft.id,
        patch: { slides: slidesToSave },
      });
      clearEditedSnapshot(saved.id, slidesToSave);
      notify("success", `บันทึก Draft v${saved.version} เรียบร้อยแล้ว`);
    } catch (err) {
      notify("error", getWrapErrorMessage(err));
    }
  };

  const handleGenerate = async (houseId: string | "all"): Promise<boolean> => {
    try {
      const res = await generateMutation.mutateAsync({ houseId });
      setValidationErrors({});
      if (houseId === "all") {
        setEditedBySnapshotId({});
      } else if (activeDraft) {
        clearEditedSnapshot(activeDraft.id);
      }
      notify(
        "success",
        houseId === "all"
          ? `สร้าง Draft ใหม่ครบ ${res.snapshots.length} บ้านแล้ว`
          : `สร้าง Draft ใหม่ของบ้าน${activeHouseSummary?.name ?? ""}แล้ว`,
      );
      return true;
    } catch (err) {
      notify("error", getWrapErrorMessage(err));
      return false;
    }
  };

  const requestGenerate = (houseId: string | "all") => {
    if (houseId === "all") {
      const affected = houses
        .filter((h) => h.draftSnapshot !== null)
        .map((h) => h.house.name);
      if (affected.length > 0) {
        setConfirmAction({
          kind: "generate_overwrite",
          houseId: "all",
          affectedHouseNames: affected,
        });
        return;
      }
      void handleGenerate("all");
      return;
    }

    const houseSummary = houses.find((h) => h.house.id === houseId);
    const hasExistingDraft =
      Boolean(activeDraft) || Boolean(houseSummary?.draftSnapshot);
    if (hasExistingDraft) {
      setConfirmAction({
        kind: "generate_overwrite",
        houseId,
        affectedHouseNames: [
          activeHouseSummary?.name ?? houseSummary?.house.name ?? "",
        ],
      });
      return;
    }

    void handleGenerate(houseId);
  };

  const handleToggleGlobalOpen = async () => {
    const currentSettings = listQuery.data?.settings;
    if (!currentSettings) return;
    try {
      const updated = await settingsMutation.mutateAsync({
        isOpen: !currentSettings.isOpen,
        opensAt: currentSettings.opensAt,
      });
      notify(
        "success",
        updated.isOpen
          ? "เปิดให้ชม LG Wrap สำหรับน้องค่ายแล้ว"
          : "ปิดการเข้าชม LG Wrap ชั่วคราวแล้ว",
      );
    } catch (err) {
      notify("error", getWrapErrorMessage(err));
    }
  };

  const handleSaveOpensAt = async () => {
    const currentSettings = listQuery.data?.settings;
    if (!currentSettings) return;
    try {
      await settingsMutation.mutateAsync({
        isOpen: currentSettings.isOpen,
        opensAt:
          opensAtDraft === null
            ? currentSettings.opensAt
            : opensAtDraft.trim() || null,
      });
      notify("success", "บันทึกเวลาเปิด Wrap เรียบร้อยแล้ว");
    } catch (err) {
      notify("error", getWrapErrorMessage(err));
    }
  };

  const handleExecuteConfirm = async () => {
    if (!confirmAction) return;
    try {
      if (confirmAction.kind === "generate_overwrite") {
        const ok = await handleGenerate(confirmAction.houseId);
        if (ok) {
          setConfirmAction(null);
        }
        return;
      }

      if (confirmAction.kind === "publish_one") {
        const unsavedSlides = editedBySnapshotId[confirmAction.snapshotId];
        if (unsavedSlides) {
          const errors = validateAdminSlides(unsavedSlides);
          if (Object.keys(errors).length > 0) {
            if (confirmAction.snapshotId === activeDraft?.id) {
              setValidationErrors(errors);
            }
            notify(
              "error",
              `Draft บ้าน${confirmAction.houseName} มีข้อมูลไม่ถูกต้อง กรุณาแก้ไขก่อนเผยแพร่`,
            );
            setConfirmAction(null);
            return;
          }
          await updateSnapshotMutation.mutateAsync({
            snapshotId: confirmAction.snapshotId,
            patch: { slides: unsavedSlides },
          });
          clearEditedSnapshot(confirmAction.snapshotId, unsavedSlides);
        }

        await publishMutation.mutateAsync(confirmAction.snapshotId);
        clearEditedSnapshot(confirmAction.snapshotId);
        notify("success", `เผยแพร่ Wrap บ้าน${confirmAction.houseName}แล้ว`);
      } else if (confirmAction.kind === "unpublish_one") {
        await unpublishMutation.mutateAsync(confirmAction.snapshotId);
        notify(
          "success",
          `ยกเลิกเผยแพร่ Wrap บ้าน${confirmAction.houseName}แล้ว`,
        );
      } else {
        for (const target of confirmAction.targets) {
          const unsavedSlides = editedBySnapshotId[target.snapshotId];
          if (!unsavedSlides) continue;
          const errors = validateAdminSlides(unsavedSlides);
          if (Object.keys(errors).length > 0) {
            if (target.snapshotId === activeDraft?.id) {
              setValidationErrors(errors);
            }
            notify(
              "error",
              `Draft บ้าน${target.houseName} มีข้อมูลไม่ถูกต้อง กรุณาแก้ไขก่อนเผยแพร่`,
            );
            setConfirmAction(null);
            return;
          }
        }

        for (const target of confirmAction.targets) {
          const unsavedSlides = editedBySnapshotId[target.snapshotId];
          if (unsavedSlides) {
            await updateSnapshotMutation.mutateAsync({
              snapshotId: target.snapshotId,
              patch: { slides: unsavedSlides },
            });
            clearEditedSnapshot(target.snapshotId, unsavedSlides);
          }
          await publishMutation.mutateAsync(target.snapshotId);
          clearEditedSnapshot(target.snapshotId);
        }
        notify(
          "success",
          `เผยแพร่ Draft ครบ ${confirmAction.targets.length} บ้านเรียบร้อยแล้ว`,
        );
      }
      setConfirmAction(null);
    } catch (err) {
      notify("error", getWrapErrorMessage(err));
    }
  };

  const draftTargetsForPublishAll = houses
    .filter((h) => h.draftSnapshot !== null)
    .map((h) => ({
      snapshotId: h.draftSnapshot!.id,
      houseName: h.house.name,
    }));

  const isConfirmBusy =
    publishMutation.isPending ||
    unpublishMutation.isPending ||
    updateSnapshotMutation.isPending ||
    generateMutation.isPending;

  if (listQuery.isLoading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#0d193b] p-6 text-[#FEFFED]">
        กำลังโหลดข้อมูล LG Wrap ของทั้ง 8 บ้าน…
      </div>
    );
  }

  if (listQuery.error || !listQuery.data) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-950/30 p-6 text-[#FEFFED]">
        <p className="text-th-h3 font-semibold">
          โหลดข้อมูล Admin Wrap ไม่สำเร็จ
        </p>
        <p className="text-body mt-1 opacity-80">
          {getWrapErrorMessage(listQuery.error)}
        </p>
        <button
          type="button"
          onClick={() => void listQuery.refetch()}
          className="text-button mt-4 rounded-xl bg-white/15 px-4 py-2 font-medium hover:bg-white/25"
        >
          ลองใหม่อีกครั้ง
        </button>
      </div>
    );
  }

  const settings = listQuery.data.settings;

  return (
    <section className="space-y-6 text-[#FEFFED]">
      {/* Global Wrap Settings & Bulk Controls */}
      <div className="rounded-2xl border border-white/10 bg-[#0d193b] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-th-h2 font-bold">ตั้งค่า LG Wrap ทั้งระบบ</h2>
            <p className="text-body-sm mt-0.5 text-[#FEFFED]/70">
              ตัวเลขทั้งหมดคำนวณจากฐานข้อมูล หน้านี้ใช้สำหรับตรวจสอบ ปรับแก้
              Preview และเผยแพร่
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={settingsMutation.isPending}
              onClick={() => void handleToggleGlobalOpen()}
              className={`text-button rounded-xl px-4 py-2 font-semibold transition disabled:opacity-50 ${
                settings.isOpen
                  ? "bg-emerald-400/20 text-emerald-200 hover:bg-emerald-400/30"
                  : "bg-rose-400/20 text-rose-200 hover:bg-rose-400/30"
              }`}
            >
              {settings.isOpen ? "สถานะ: เปิดให้ชมอยู่" : "สถานะ: ปิดอยู่"}
            </button>

            <button
              type="button"
              disabled={generateMutation.isPending}
              onClick={() => requestGenerate("all")}
              className="text-button rounded-xl border border-white/20 px-4 py-2 font-medium hover:bg-white/10 disabled:opacity-50"
            >
              Generate Draft ทุกบ้าน
            </button>

            <button
              type="button"
              disabled={draftTargetsForPublishAll.length === 0}
              onClick={() =>
                setConfirmAction({
                  kind: "publish_all",
                  targets: draftTargetsForPublishAll,
                })
              }
              className="text-button rounded-xl bg-[#FCACC9] px-4 py-2 font-semibold text-[#081738] hover:opacity-90 disabled:opacity-40"
            >
              Publish All ({draftTargetsForPublishAll.length})
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-white/10 pt-4">
          <label className="flex flex-col gap-1">
            <span className="text-caption text-[#FEFFED]/70">
              วันเวลาเปิดให้ชม (ISO 8601, เว้นว่างได้)
            </span>
            <input
              type="text"
              value={opensAtDraft ?? settings.opensAt ?? ""}
              onChange={(e) => setOpensAtDraft(e.target.value)}
              placeholder="2026-12-20T09:00:00.000Z"
              className="text-body w-72 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[#FEFFED] placeholder:text-white/30"
            />
          </label>
          <button
            type="button"
            disabled={settingsMutation.isPending}
            onClick={() => void handleSaveOpensAt()}
            className="text-button rounded-xl border border-white/20 px-4 py-2 font-medium hover:bg-white/10 disabled:opacity-50"
          >
            บันทึกเวลาเปิด
          </button>
        </div>
      </div>

      {/* Main Split: 8-House Selector + Per-Slide Editor */}
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* House Selector */}
        <aside className="space-y-2 rounded-2xl border border-white/10 bg-[#0d193b] p-4">
          <h3 className="text-th-h4 px-2 font-semibold text-[#FEFFED]/80">
            เลือกบ้าน ({houses.length})
          </h3>
          <div className="space-y-1.5">
            {houses.map((item) => {
              const badge = houseStatusLabel(item);
              const selected = item.house.id === activeHouseId;
              return (
                <button
                  key={item.house.id}
                  type="button"
                  onClick={() => {
                    setSelectedHouseId(item.house.id);
                    setValidationErrors({});
                  }}
                  className={`flex w-full flex-col items-start gap-1 rounded-xl border px-3 py-2.5 text-left transition ${
                    selected
                      ? "border-[#FCACC9] bg-white/10"
                      : "border-transparent bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <div className="flex w-full items-center gap-2">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: item.house.color ?? "#FCACC9" }}
                    />
                    <span className="text-body truncate font-semibold">
                      บ้าน{item.house.name}
                    </span>
                  </div>
                  <span
                    className={`text-caption rounded-full px-2 py-0.5 ${badge.tone}`}
                  >
                    {badge.label}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* House Detail & Slide Editor */}
        <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0d193b] p-5">
          {detailQuery.isLoading ? (
            <p className="text-body opacity-75">กำลังโหลดข้อมูลบ้าน…</p>
          ) : activeHouseId && !detailQuery.data ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-5 text-[#FEFFED]">
              <p className="text-th-h3 font-semibold">
                โหลดข้อมูลบ้าน{activeHouseSummary?.name ?? ""}ไม่สำเร็จ
              </p>
              <p className="text-body mt-1 opacity-80">
                {getWrapErrorMessage(detailQuery.error)}
              </p>
              <button
                type="button"
                onClick={() => void detailQuery.refetch()}
                className="text-button mt-4 rounded-xl bg-white/15 px-4 py-2 font-medium hover:bg-white/25"
              >
                ลองใหม่อีกครั้ง
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h3 className="text-th-h2 font-bold">
                    บ้าน{activeHouseSummary?.name ?? "-"}
                  </h3>
                  <p className="text-body-sm text-[#FEFFED]/70">
                    {activeDraft
                      ? `กำลังแก้ไข Draft v${activeDraft.version}`
                      : activePublished
                        ? `กำลังดู Published v${activePublished.version} (อ่านอย่างเดียว)`
                        : "ยังไม่มี Snapshot สำหรับบ้านนี้"}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={generateMutation.isPending || !activeHouseId}
                    onClick={() => requestGenerate(activeHouseId)}
                    className="text-button rounded-xl border border-white/20 px-3.5 py-2 font-medium hover:bg-white/10 disabled:opacity-50"
                  >
                    {activeDraft ? "สร้าง Draft ใหม่" : "สร้าง Draft"}
                  </button>

                  {displayedSnapshot && (
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      className="text-button rounded-xl border border-[#DBBCF5]/50 bg-[#DBBCF5]/15 px-3.5 py-2 font-medium text-[#DBBCF5] hover:bg-[#DBBCF5]/25"
                    >
                      Preview
                    </button>
                  )}

                  {activeDraft && (
                    <>
                      <button
                        type="button"
                        disabled={updateSnapshotMutation.isPending}
                        onClick={() => void handleSaveDraft()}
                        className="text-button rounded-xl bg-white/15 px-3.5 py-2 font-semibold hover:bg-white/25 disabled:opacity-50"
                      >
                        {updateSnapshotMutation.isPending
                          ? "กำลังบันทึก…"
                          : "บันทึก Draft"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            kind: "publish_one",
                            snapshotId: activeDraft.id,
                            houseName: activeHouseSummary?.name ?? "",
                          })
                        }
                        className="text-button rounded-xl bg-[#FCACC9] px-3.5 py-2 font-semibold text-[#081738] hover:opacity-90"
                      >
                        Publish
                      </button>
                    </>
                  )}

                  {activePublished && (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          kind: "unpublish_one",
                          snapshotId: activePublished.id,
                          houseName: activeHouseSummary?.name ?? "",
                        })
                      }
                      className="text-button rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 font-medium text-rose-200 hover:bg-rose-500/25"
                    >
                      Unpublish
                    </button>
                  )}
                </div>
              </div>

              {/* Guard banner when viewing a published snapshot without a draft */}
              {!isEditingDraft && activePublished && (
                <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3.5 text-amber-100">
                  <p className="text-body-sm font-medium">
                    ไม่สามารถแก้ไข Wrap ที่เผยแพร่แล้วโดยตรงได้ กดปุ่ม{" "}
                    <strong>&ldquo;สร้าง Draft&rdquo;</strong> ด้านบนเพื่อสร้าง
                    Draft ใหม่ก่อนแก้ไขและเผยแพร่ทับเวอร์ชันเดิม
                  </p>
                </div>
              )}

              {!displayedSnapshot ? (
                <div className="rounded-xl border border-dashed border-white/20 p-8 text-center">
                  <p className="text-body opacity-75">
                    ยังไม่มี Wrap Snapshot ของบ้านนี้ กด &ldquo;สร้าง
                    Draft&rdquo; เพื่อคำนวณตัวเลขจากฐานข้อมูล
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {currentSlides.map((slide, index) => {
                    if (!isKnownWrapSlide(slide)) return null;
                    const overridden = new Set(slide.overriddenFields ?? []);
                    const hasAnyOverride = overridden.size > 0;

                    return (
                      <div
                        key={slide.id}
                        className="rounded-xl border border-white/10 bg-white/5 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-caption rounded-md bg-white/10 px-2 py-0.5 font-mono uppercase">
                              {index + 1}. {slide.type}
                            </span>
                            {hasAnyOverride && (
                              <span className="text-caption rounded-full bg-amber-400/20 px-2.5 py-0.5 font-semibold text-amber-200">
                                Overridden
                              </span>
                            )}
                          </div>

                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              disabled={!isEditingDraft}
                              checked={Boolean(slide.hidden)}
                              onChange={(e) =>
                                updateSlideAt(index, (prev) => ({
                                  ...prev,
                                  hidden: e.target.checked,
                                }))
                              }
                            />
                            <span className="opacity-80">ซ่อนสไลด์นี้</span>
                          </label>
                        </div>

                        <div className="mt-3 space-y-3">
                          {slide.type === "camp_intro" && (
                            <label className="flex flex-col gap-1">
                              <span className="text-caption opacity-75">
                                จำนวนวัน (days)
                                {overridden.has("days") && " · Overridden"}
                              </span>
                              <input
                                type="number"
                                min={1}
                                max={30}
                                disabled={!isEditingDraft}
                                value={slide.days}
                                onChange={(e) =>
                                  updateSlideAt(index, (prev) =>
                                    prev.type === "camp_intro"
                                      ? {
                                          ...prev,
                                          days: Number(e.target.value),
                                          overriddenFields: markOverriddenField(
                                            prev.overriddenFields,
                                            "days",
                                          ),
                                        }
                                      : prev,
                                  )
                                }
                                className="text-body w-36 rounded-lg border border-white/15 bg-black/20 px-3 py-1.5 disabled:opacity-50"
                              />
                              {validationErrors[`${slide.id}.days`] && (
                                <span className="text-caption text-rose-300">
                                  {validationErrors[`${slide.id}.days`]}
                                </span>
                              )}
                            </label>
                          )}

                          {slide.type === "badges" && (
                            <label className="flex flex-col gap-1">
                              <span className="text-caption opacity-75">
                                จำนวน Badges (เว้นว่าง = null ซ่อนสไลด์)
                                {overridden.has("count") && " · Overridden"}
                              </span>
                              <input
                                type="number"
                                min={0}
                                disabled={!isEditingDraft}
                                value={slide.count ?? ""}
                                onChange={(e) =>
                                  updateSlideAt(index, (prev) =>
                                    prev.type === "badges"
                                      ? {
                                          ...prev,
                                          count: parseNullableIntInput(
                                            e.target.value,
                                          ),
                                          overriddenFields: markOverriddenField(
                                            prev.overriddenFields,
                                            "count",
                                          ),
                                        }
                                      : prev,
                                  )
                                }
                                className="text-body w-44 rounded-lg border border-white/15 bg-black/20 px-3 py-1.5 disabled:opacity-50"
                              />
                              {validationErrors[`${slide.id}.count`] && (
                                <span className="text-caption text-rose-300">
                                  {validationErrors[`${slide.id}.count`]}
                                </span>
                              )}
                            </label>
                          )}

                          {slide.type === "game_score" && (
                            <label className="flex flex-col gap-1">
                              <span className="text-caption opacity-75">
                                คะแนนเกม (เว้นว่าง = null ซ่อนสไลด์)
                                {overridden.has("points") && " · Overridden"}
                              </span>
                              <input
                                type="number"
                                min={0}
                                disabled={!isEditingDraft}
                                value={slide.points ?? ""}
                                onChange={(e) =>
                                  updateSlideAt(index, (prev) =>
                                    prev.type === "game_score"
                                      ? {
                                          ...prev,
                                          points: parseNullableIntInput(
                                            e.target.value,
                                          ),
                                          overriddenFields: markOverriddenField(
                                            prev.overriddenFields,
                                            "points",
                                          ),
                                        }
                                      : prev,
                                  )
                                }
                                className="text-body w-44 rounded-lg border border-white/15 bg-black/20 px-3 py-1.5 disabled:opacity-50"
                              />
                              {validationErrors[`${slide.id}.points`] && (
                                <span className="text-caption text-rose-300">
                                  {validationErrors[`${slide.id}.points`]}
                                </span>
                              )}
                            </label>
                          )}

                          {slide.type === "house_messages" && (
                            <label className="flex flex-col gap-1">
                              <span className="text-caption opacity-75">
                                จำนวนจดหมาย/ข้อความ (เว้นว่าง = null ซ่อนสไลด์)
                                {overridden.has("count") && " · Overridden"}
                              </span>
                              <input
                                type="number"
                                min={0}
                                disabled={!isEditingDraft}
                                value={slide.count ?? ""}
                                onChange={(e) =>
                                  updateSlideAt(index, (prev) =>
                                    prev.type === "house_messages"
                                      ? {
                                          ...prev,
                                          count: parseNullableIntInput(
                                            e.target.value,
                                          ),
                                          overriddenFields: markOverriddenField(
                                            prev.overriddenFields,
                                            "count",
                                          ),
                                        }
                                      : prev,
                                  )
                                }
                                className="text-body w-44 rounded-lg border border-white/15 bg-black/20 px-3 py-1.5 disabled:opacity-50"
                              />
                              {validationErrors[`${slide.id}.count`] && (
                                <span className="text-caption text-rose-300">
                                  {validationErrors[`${slide.id}.count`]}
                                </span>
                              )}
                            </label>
                          )}

                          {slide.type === "staff_letter" && (
                            <div className="space-y-2.5">
                              <label className="flex flex-col gap-1">
                                <span className="text-caption opacity-75">
                                  ข้อความจดหมายจากพี่บ้าน
                                  {overridden.has("text") && " · Overridden"}
                                </span>
                                <textarea
                                  rows={3}
                                  disabled={!isEditingDraft}
                                  value={slide.text}
                                  onChange={(e) =>
                                    updateSlideAt(index, (prev) =>
                                      prev.type === "staff_letter"
                                        ? {
                                            ...prev,
                                            text: e.target.value,
                                            overriddenFields:
                                              markOverriddenField(
                                                prev.overriddenFields,
                                                "text",
                                              ),
                                          }
                                        : prev,
                                    )
                                  }
                                  className="text-body w-full rounded-lg border border-white/15 bg-black/20 px-3 py-2 disabled:opacity-50"
                                />
                                {validationErrors[`${slide.id}.text`] && (
                                  <span className="text-caption text-rose-300">
                                    {validationErrors[`${slide.id}.text`]}
                                  </span>
                                )}
                              </label>

                              <label className="flex flex-col gap-1">
                                <span className="text-caption opacity-75">
                                  ลงชื่อท้ายจดหมาย (signoff)
                                  {overridden.has("signoff") && " · Overridden"}
                                </span>
                                <input
                                  type="text"
                                  disabled={!isEditingDraft}
                                  value={slide.signoff}
                                  onChange={(e) =>
                                    updateSlideAt(index, (prev) =>
                                      prev.type === "staff_letter"
                                        ? {
                                            ...prev,
                                            signoff: e.target.value,
                                            overriddenFields:
                                              markOverriddenField(
                                                prev.overriddenFields,
                                                "signoff",
                                              ),
                                          }
                                        : prev,
                                    )
                                  }
                                  className="text-body w-full rounded-lg border border-white/15 bg-black/20 px-3 py-1.5 disabled:opacity-50"
                                />
                                {validationErrors[`${slide.id}.signoff`] && (
                                  <span className="text-caption text-rose-300">
                                    {validationErrors[`${slide.id}.signoff`]}
                                  </span>
                                )}
                              </label>
                            </div>
                          )}

                          {(slide.type === "cover" ||
                            slide.type === "closing") && (
                            <p className="text-body-sm opacity-65">
                              ใช้โครงสร้างมาตรฐานตามธีมบ้าน
                              {activeHouseSummary?.name}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Live Preview reuses FE-02 WrapViewer + FE-03 WRAP_SLIDE_REGISTRY */}
      {previewOpen && displayedSnapshot && (
        <WrapViewer
          slides={currentSlides}
          theme={activeTheme}
          registry={WRAP_SLIDE_REGISTRY}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      {/* Confirmation Dialog for Publish / Publish All / Unpublish / Overwrite Draft */}
      <ConfirmDialog
        open={confirmAction !== null}
        busy={isConfirmBusy}
        danger={
          confirmAction?.kind === "unpublish_one" ||
          confirmAction?.kind === "generate_overwrite"
        }
        title={
          confirmAction?.kind === "generate_overwrite"
            ? confirmAction.houseId === "all"
              ? `ยืนยันสร้าง Draft ใหม่ทับของเดิม (${confirmAction.affectedHouseNames.length} บ้าน)?`
              : `ยืนยันสร้าง Draft ใหม่ทับบ้าน${confirmAction.affectedHouseNames[0] ?? ""}?`
            : confirmAction?.kind === "publish_all"
              ? `ยืนยันเผยแพร่ Wrap ทั้งหมด (${confirmAction.targets.length} บ้าน)?`
              : confirmAction?.kind === "unpublish_one"
                ? `ยกเลิกการเผยแพร่ Wrap บ้าน${confirmAction.houseName}?`
                : `ยืนยันเผยแพร่ Wrap บ้าน${confirmAction?.houseName ?? ""}?`
        }
        description={
          confirmAction?.kind === "generate_overwrite"
            ? `Draft เดิมที่ยังไม่ได้เผยแพร่จะถูกเขียนทับ (${confirmAction.affectedHouseNames.map((n) => `บ้าน${n}`).join(", ")}) ยืนยันดำเนินการต่อหรือไม่?`
            : confirmAction?.kind === "publish_all"
              ? "Draft ของทุกบ้านที่พร้อมจะถูกบันทึกและเผยแพร่แทนเวอร์ชันเดิม และน้องค่ายจะมองเห็นได้ทันทีเมื่อเปิดระบบ Wrap"
              : confirmAction?.kind === "unpublish_one"
                ? "น้องค่ายในบ้านนี้จะไม่เห็น Wrap จนกว่าจะมีการเผยแพร่ใหม่อีกครั้ง"
                : "การแก้ไขที่ยังไม่บันทึกจะถูกบันทึกก่อนเผยแพร่ และเมื่อเผยแพร่แล้วจะไม่สามารถแก้ไขเวอร์ชันนี้โดยตรงได้"
        }
        confirmLabel={
          confirmAction?.kind === "generate_overwrite"
            ? "ยืนยันสร้าง Draft ใหม่"
            : confirmAction?.kind === "unpublish_one"
              ? "ยืนยัน Unpublish"
              : "ยืนยันเผยแพร่"
        }
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => void handleExecuteConfirm()}
      />
    </section>
  );
}
