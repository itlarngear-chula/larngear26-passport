/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  CameraOff,
  Check,
  ChevronLeft,
  Clock,
  Gamepad2,
  Home,
  Keyboard,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Star,
  User,
  WifiOff,
  X,
} from "lucide-react";
import { useDialogFocusTrap } from "@/components/auth/useDialogFocusTrap";
import { useMyBadges, useScanBadge } from "@/hooks/useBadges";
import {
  BadgeApiError,
  getBadgeErrorMessage,
  getBadgeScanStatusMessage,
  type BadgeScanMethod,
  type BadgeScanResponse,
} from "@/types/badges";
import "./badge-animations.css";
import {
  extractBadgeQrToken,
  formatBadgeThaiDate,
  formatBadgeThaiDateTime,
  normalizeTypedBoothCode,
} from "./badge-format";
import { BadgeStampRing } from "./BadgeStampRing";
import { PassportStarTrack } from "./PassportStarTrack";
import { QrCameraView, type CameraErrorReason } from "./QrCameraView";

type ScanScreenPhase =
  | { kind: "permission_prompt" } // A1
  | { kind: "scanning" } // A2
  | { kind: "manual_sheet"; inlineError: string | null } // A3 / A4
  | { kind: "camera_denied"; reason: CameraErrorReason } // A5
  | { kind: "verifying"; viaCamera: boolean } // A6
  | { kind: "result"; response: BadgeScanResponse } // B1 - B4 & no_house
  | { kind: "error"; message: string }; // B5

export interface BadgeScanExperienceProps {
  /** Back link target (defaults to `/` until `/profile` lands in IT-130). */
  backHref?: string;
  /** Optional QR token from `/badges/scan?token=...` (native phone camera deep link). */
  initialQrToken?: string;
}

const MAX_SCAN_CODE_LENGTH = 128;

function formatCountdownClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = String(safe % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

/**
 * Complete `/badges/scan` experience matching Figma IT-224 (A1-A6, B1-B5, and 4-item bottom nav).
 */
export function BadgeScanExperience({
  backHref = "/",
  initialQrToken,
}: BadgeScanExperienceProps) {
  const { data: collection } = useMyBadges();
  const scanMutation = useScanBadge();
  const initialDeepLinkCode = initialQrToken
    ? extractBadgeQrToken(initialQrToken)
    : "";

  const [phase, setPhase] = useState<ScanScreenPhase>(() =>
    initialDeepLinkCode
      ? { kind: "verifying", viaCamera: false }
      : { kind: "permission_prompt" },
  );
  const [manualInput, setManualInput] = useState("");
  const [lastAttempt, setLastAttempt] = useState<{
    code: string;
    method: BadgeScanMethod;
  } | null>(() =>
    initialDeepLinkCode ? { code: initialDeepLinkCode, method: "qr" } : null,
  );
  const [countdownSec, setCountdownSec] = useState(0);
  const handledInitialTokenRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);
  const scanMutateAsyncRef = useRef(scanMutation.mutateAsync);
  const activeDialogRef = useRef<HTMLElement | null>(null);

  const isDialogPhase =
    phase.kind === "manual_sheet" ||
    phase.kind === "result" ||
    phase.kind === "error";

  useDialogFocusTrap(activeDialogRef, isDialogPhase);

  useEffect(() => {
    if (!isDialogPhase) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setPhase({ kind: "scanning" });
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isDialogPhase]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    scanMutateAsyncRef.current = scanMutation.mutateAsync;
  }, [scanMutation.mutateAsync]);

  // Auto-submit deep-link ?token=... scanned from a native phone camera
  useEffect(() => {
    if (!initialDeepLinkCode) return;
    if (handledInitialTokenRef.current === initialDeepLinkCode) return;
    handledInitialTokenRef.current = initialDeepLinkCode;

    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }

    if (initialDeepLinkCode.length > MAX_SCAN_CODE_LENGTH) {
      queueMicrotask(() => {
        if (!isMountedRef.current) return;
        setPhase({
          kind: "result",
          response: { status: "invalid", badge: null },
        });
      });
      return;
    }

    void scanMutateAsyncRef
      .current({ code: initialDeepLinkCode, method: "qr" })
      .then((response) => {
        if (!isMountedRef.current) return;
        if (response.status === "rate_limited") {
          setCountdownSec(response.retryAfter ?? 60);
        }
        setPhase({ kind: "result", response });
      })
      .catch((err: unknown) => {
        if (!isMountedRef.current) return;
        if (err instanceof BadgeApiError && err.code === "VALIDATION_ERROR") {
          setPhase({
            kind: "result",
            response: { status: "invalid", badge: null },
          });
          return;
        }
        setPhase({ kind: "error", message: getBadgeErrorMessage(err) });
      });
  }, [initialDeepLinkCode]);

  // Live countdown ticker for B4 (rate_limited)
  useEffect(() => {
    if (countdownSec <= 0) return;
    const id = window.setInterval(() => {
      setCountdownSec((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [countdownSec]);

  const earnedCount = collection?.earnedCount ?? 0;
  const totalCount = collection?.totalCount ?? 18;

  const submitCode = async (
    rawCode: string,
    method: BadgeScanMethod,
    options?: { viaCamera?: boolean },
  ) => {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      if (phase.kind === "manual_sheet") {
        setPhase({
          kind: "manual_sheet",
          inlineError: "กรุณากรอกรหัสบูธก่อนกดยืนยัน",
        });
      }
      return;
    }

    const codeToSend =
      method === "manual"
        ? normalizeTypedBoothCode(trimmed)
        : extractBadgeQrToken(trimmed);
    if (codeToSend.length > MAX_SCAN_CODE_LENGTH) {
      if (method === "manual") {
        setPhase({
          kind: "manual_sheet",
          inlineError: getBadgeScanStatusMessage("invalid"),
        });
      } else {
        setPhase({
          kind: "result",
          response: { status: "invalid", badge: null },
        });
      }
      return;
    }
    setLastAttempt({ code: codeToSend, method });
    setPhase({ kind: "verifying", viaCamera: options?.viaCamera ?? true });

    try {
      const response = await scanMutation.mutateAsync({
        code: codeToSend,
        method,
      });

      if (response.status === "rate_limited") {
        setCountdownSec(response.retryAfter ?? 60);
        setPhase({ kind: "result", response });
        return;
      }

      if (response.status === "invalid" && method === "manual") {
        setPhase({
          kind: "manual_sheet",
          inlineError: getBadgeScanStatusMessage("invalid"),
        });
        return;
      }

      setManualInput("");
      setPhase({ kind: "result", response });
    } catch (err) {
      if (err instanceof BadgeApiError && err.code === "VALIDATION_ERROR") {
        if (method === "manual") {
          setPhase({
            kind: "manual_sheet",
            inlineError: getBadgeScanStatusMessage("invalid"),
          });
        } else {
          setPhase({
            kind: "result",
            response: { status: "invalid", badge: null },
          });
        }
        return;
      }
      setPhase({ kind: "error", message: getBadgeErrorMessage(err) });
    }
  };

  const handleStartCamera = () => {
    setPhase({ kind: "scanning" });
  };

  const handleCameraError = (reason: CameraErrorReason) => {
    setPhase({ kind: "camera_denied", reason });
  };

  const handleOpenManualSheet = () => {
    setPhase({ kind: "manual_sheet", inlineError: null });
  };

  const isCameraActive =
    phase.kind === "scanning" ||
    phase.kind === "manual_sheet" ||
    (phase.kind === "verifying" && phase.viaCamera);

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#040a1d] sm:p-4">
      <main className="relative flex min-h-dvh w-full max-w-[402px] flex-col overflow-hidden bg-[#081738] text-[#feffed] sm:min-h-[844px] sm:rounded-[32px] sm:shadow-2xl">
        {/* Cosmic left-side backdrop illustration from Figma A1 */}
        {!isCameraActive && (
          <img
            src="/images/badges/bg-cosmos.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -top-[30px] -left-[70px] z-0 h-[824px] w-[420px] max-w-none object-cover opacity-45"
          />
        )}

        {/* Background live camera layer for A2 / A3 / A4 / A6 */}
        {isCameraActive && (
          <div className="absolute inset-0 z-0">
            <QrCameraView
              active={phase.kind === "scanning"}
              paused={phase.kind !== "scanning"}
              onDetect={(code) => void submitCode(code, "qr")}
              onCameraError={handleCameraError}
            />
          </div>
        )}

        {/* Top Header Bar (matches Figma A1/A2/B1-B5 with real badge-icon.png) */}
        <header className="relative z-20 flex items-center justify-between gap-3 px-4 pt-12 pb-3">
          <Link
            href={backHref}
            aria-label="ย้อนกลับ"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#feffed]/12 text-[#feffed] transition hover:bg-[#feffed]/20"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>

          <h1 className="flex-1 text-center text-lg font-semibold text-[#feffed]">
            สแกนรับเหรียญตรา
          </h1>

          <Link
            href={backHref}
            aria-label={`เหรียญตรา ${earnedCount} จาก ${totalCount}`}
            className="flex w-11 shrink-0 flex-col items-center gap-0.5"
          >
            <img
              src="/images/badges/badge-icon.png"
              alt=""
              className="h-[26px] w-[26px] rounded-full object-cover"
            />
            <span className="text-xs font-semibold text-[#dbbcf5]">
              {earnedCount}/{totalCount}
            </span>
          </Link>
        </header>

        {/* ===== A1: Camera Permission Prompt ===== */}
        {phase.kind === "permission_prompt" && (
          <section className="relative z-10 flex flex-1 flex-col justify-between px-6 pt-3 pb-28">
            {/* Passport Card + Mascot Illustration (matches Figma A1) */}
            <div className="relative mx-auto my-3 flex h-[236px] w-full max-w-[330px] items-center justify-center">
              <div className="relative flex h-[170px] w-[230px] -rotate-4 flex-col rounded-[14px] bg-[#feffed] px-[18px] py-4 text-[#3f3f95] shadow-[0_24px_25px_rgba(0,0,0,0.45)]">
                <span className="text-[11px] font-semibold tracking-[1px]">
                  LARNGEAR PASSPORT
                </span>
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex h-[88px] w-[88px] shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed border-[#3f3f95] text-center text-[11px] leading-[15px]">
                    <span>ช่อง</span>
                    <span>ประทับตรา</span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2">
                    <span className="h-1.5 w-full rounded bg-[#3f3f95]/25" />
                    <span className="h-1.5 w-3/4 rounded bg-[#3f3f95]/25" />
                    <span className="h-1.5 w-5/6 rounded bg-[#3f3f95]/25" />
                  </div>
                </div>
              </div>

              {/* Mascot peeking over top-right of the passport card */}
              <img
                src="/images/badges/mascot-stamp.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 right-1 h-[156px] w-[124px] rotate-10 object-contain drop-shadow-lg"
              />

              {/* Circular camera badge on bottom-left */}
              <div className="absolute bottom-2 left-6 flex h-[68px] w-[68px] items-center justify-center rounded-full border-[3px] border-[#081738] bg-[#3f3f95] text-[#feffed] shadow-lg">
                <Camera className="h-7 w-7" />
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-bold text-[#feffed]">
                ขอใช้กล้องสแกน QR หน่อยนะ
              </h2>
              <p className="mt-2 text-[15px] leading-6 text-[#b3cee9]">
                กล้องใช้อ่าน QR ที่บูธแต่ละภาคเท่านั้น
                เพื่อประทับเหรียญตราลงพาสปอร์ตของน้อง
              </p>

              <ul className="mt-4 space-y-2.5 text-sm text-[#feffed]">
                <li className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#10b981]/20 text-[#34d399]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>ไม่ถ่ายรูปและไม่เก็บภาพใด ๆ</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#10b981]/20 text-[#34d399]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>ปิดกล้องทันทีเมื่อออกจากหน้านี้</span>
                </li>
              </ul>

              <div className="mt-7 space-y-2">
                <button
                  type="button"
                  onClick={handleStartCamera}
                  className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#dbbcf5] text-base font-semibold text-[#07274d] transition hover:opacity-90"
                >
                  <Camera className="h-5 w-5" />
                  <span>อนุญาตใช้กล้อง</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenManualSheet}
                  className="flex h-11 w-full items-center justify-center text-[15px] font-medium text-[#dbbcf5] underline underline-offset-4 transition hover:text-[#feffed]"
                >
                  ไม่สะดวก พิมพ์รหัสบูธแทน
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ===== A2: Live Camera Scanning Overlay ===== */}
        {phase.kind === "scanning" && (
          <section className="pointer-events-none relative z-10 flex flex-1 flex-col justify-end px-6 pb-28">
            <div className="pointer-events-auto text-center">
              <p className="text-[17px] font-semibold text-[#feffed]">
                เล็ง QR ที่บูธให้อยู่ในกรอบ
              </p>
              <p className="mt-0.5 text-sm text-[#b3cee9]">
                เจอรหัสเมื่อไหร่ ระบบสแกนให้เองทันที
              </p>

              <button
                type="button"
                onClick={handleOpenManualSheet}
                className="mt-6 flex h-[52px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#dbbcf5] text-base font-semibold text-[#07274d] transition hover:opacity-90"
              >
                <Keyboard className="h-5 w-5" />
                <span>พิมพ์รหัสบูธแทน</span>
              </button>

              <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-[#94a3b8]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>ใช้กล้องเฉพาะหน้านี้ ไม่บันทึกภาพ ปิดทันทีเมื่อออก</span>
              </p>
            </div>
          </section>
        )}

        {/* ===== A5: Camera Denied / Unavailable with Inline Manual Form ===== */}
        {phase.kind === "camera_denied" && (
          <section className="relative z-10 flex flex-1 flex-col justify-between px-6 pt-4 pb-28">
            <div className="rounded-2xl border border-dashed border-[#b3cee9]/40 bg-[#171b4a]/85 p-5 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#fcacc9]/15 text-[#fcacc9]">
                <CameraOff className="h-7 w-7" />
              </div>
              <h2 className="mt-3 text-lg font-bold text-[#feffed]">
                {phase.reason === "denied"
                  ? "กล้องถูกปิดสิทธิ์ไว้"
                  : "อุปกรณ์นี้ไม่รองรับการเปิดกล้อง"}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#b3cee9]">
                {phase.reason === "denied"
                  ? "อนุญาตการใช้กล้องในการตั้งค่าเบราว์เซอร์ หรือพิมพ์รหัสบูธ 8 หลักใต้ QR Code ด้านล่างได้เลย"
                  : "สามารถพิมพ์รหัสบูธ 8 หลักที่พิมพ์ใต้ QR Code ด้านล่างเพื่อรับเหรียญตราแทนได้เลย"}
              </p>
              <button
                type="button"
                onClick={handleStartCamera}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#dbbcf5]/40 bg-[#feffed]/10 px-4 py-2 text-xs font-semibold text-[#feffed] transition hover:bg-[#feffed]/20"
              >
                <Camera className="h-4 w-4" />
                <span>ลองเปิดกล้องอีกครั้ง</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitCode(manualInput, "manual");
              }}
              className="mt-5 rounded-2xl border border-[#dbbcf5]/45 bg-[#171b4a] p-5"
            >
              <label
                htmlFor="manual-code-fallback"
                className="block text-base font-semibold text-[#feffed]"
              >
                พิมพ์รหัสบูธ 8 หลัก
              </label>
              <input
                id="manual-code-fallback"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="เช่น CP2K 7M9X"
                className="mt-2 h-[56px] w-full rounded-[12px] border-2 border-[#dbbcf5] bg-[#feffed]/6 px-4 text-xl font-bold tracking-[3px] text-[#feffed] placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-[#94a3b8] focus:outline-none"
              />
              <p className="mt-2 text-xs text-[#94a3b8]">
                ใช้ได้ทั้งตัวอักษรและตัวเลข พิมพ์เล็กใหญ่หรือเว้นวรรคก็ได้
              </p>
              <button
                type="submit"
                disabled={!manualInput.trim()}
                className="mt-4 flex h-[52px] w-full items-center justify-center rounded-[12px] bg-[#dbbcf5] text-base font-semibold text-[#07274d] transition hover:opacity-90 disabled:opacity-45"
              >
                ยืนยันรหัส
              </button>
            </form>
          </section>
        )}

        {/* ===== A3 & A4: Manual Code Entry Bottom Sheet ===== */}
        {phase.kind === "manual_sheet" && (
          <div className="fixed inset-0 z-30 flex items-end justify-center bg-[#060a1a]/65 sm:absolute">
            <form
              ref={(node) => {
                activeDialogRef.current = node;
              }}
              tabIndex={-1}
              onSubmit={(e) => {
                e.preventDefault();
                void submitCode(manualInput, "manual");
              }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="manual-sheet-title"
              className="w-full max-w-[402px] rounded-t-[28px] border-t border-[#dbbcf5]/30 bg-[#171b4a] px-6 pt-3 pb-9 text-[#feffed] shadow-2xl focus:outline-none"
            >
              <div className="mx-auto h-[5px] w-10 rounded-full bg-[#feffed]/30" />

              <div className="mt-4 flex items-center justify-between">
                <h2
                  id="manual-sheet-title"
                  className="text-xl font-semibold text-[#feffed]"
                >
                  พิมพ์รหัสบูธ
                </h2>
                <button
                  type="button"
                  onClick={handleStartCamera}
                  aria-label="ปิด"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#feffed]/10 text-[#feffed] transition hover:bg-[#feffed]/20"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <label
                htmlFor="manual-code-sheet"
                className="mt-3 block text-sm text-[#feffed]"
              >
                รหัสบูธ
              </label>
              <input
                id="manual-code-sheet"
                type="text"
                autoFocus
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                value={manualInput}
                onChange={(e) => {
                  setManualInput(e.target.value);
                  if (phase.inlineError) {
                    setPhase({ kind: "manual_sheet", inlineError: null });
                  }
                }}
                placeholder="เช่น CP2K 7M9X"
                className={`mt-2 h-[58px] w-full rounded-[12px] border-2 bg-[#feffed]/6 px-4 text-[22px] font-bold tracking-[3px] text-[#feffed] placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-[#94a3b8] focus:outline-none ${
                  phase.inlineError ? "border-rose-400" : "border-[#dbbcf5]"
                }`}
              />

              {phase.inlineError ? (
                <p
                  role="alert"
                  className="mt-2 flex items-center gap-1.5 text-sm font-medium text-rose-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{phase.inlineError}</span>
                </p>
              ) : (
                <p className="mt-2 text-[13px] text-[#94a3b8]">
                  ใช้ได้ทั้งตัวอักษรและตัวเลข พิมพ์เล็กใหญ่หรือเว้นวรรคก็ได้
                </p>
              )}

              <button
                type="submit"
                disabled={!manualInput.trim()}
                className="mt-5 flex h-[52px] w-full items-center justify-center rounded-[12px] bg-[#dbbcf5] text-base font-semibold text-[#07274d] transition hover:opacity-90 disabled:opacity-45"
              >
                ยืนยันรหัส
              </button>

              <button
                type="button"
                onClick={handleStartCamera}
                className="mt-3 flex h-11 w-full items-center justify-center gap-1.5 text-[15px] text-[#dbbcf5] underline underline-offset-4 transition hover:text-[#feffed]"
              >
                <QrCode className="h-4 w-4" />
                <span>กลับไปสแกน QR</span>
              </button>
            </form>
          </div>
        )}

        {/* ===== A6: Verifying Loading Overlay ===== */}
        {phase.kind === "verifying" && (
          <div
            className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a1a]/75 sm:absolute"
            role="status"
            aria-live="polite"
          >
            <div className="flex flex-col items-center rounded-2xl border border-[#dbbcf5]/30 bg-[#171b4a] px-8 py-6 text-center shadow-2xl">
              <Loader2 className="h-10 w-10 text-[#dbbcf5] motion-safe:animate-spin" />
              <p className="mt-3 text-base font-semibold text-[#feffed]">
                กำลังตรวจสอบรหัสบูธ…
              </p>
            </div>
          </div>
        )}

        {/* ===== B1 - B4 & no_house: Figma-aligned Bottom Sheets ===== */}
        {phase.kind === "result" && (
          <div className="fixed inset-0 z-30 flex items-end justify-center bg-[#060a1a]/72 sm:absolute">
            <div
              ref={(node) => {
                activeDialogRef.current = node;
              }}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label={getBadgeScanStatusMessage(phase.response.status)}
              className="relative w-full max-w-[402px] overflow-hidden rounded-t-[28px] border-t border-[#dbbcf5]/30 bg-[#171b4a] px-6 pt-3 pb-8 text-[#feffed] shadow-2xl focus:outline-none"
            >
              <p className="sr-only" role="status" aria-live="polite">
                {getBadgeScanStatusMessage(phase.response.status)}
              </p>
              <div className="mx-auto h-[5px] w-10 rounded-full bg-[#feffed]/30" />

              {/* ===== B1: ได้เหรียญใหม่ ===== */}
              {phase.response.status === "success" && phase.response.badge && (
                <div className="mt-3 flex flex-col items-center text-center">
                  {/* Top Celebration Zone with sparkles + circular LARNGEAR PASSPORT stamp */}
                  <div className="relative flex w-full flex-col items-center pt-1 pb-4">
                    <span
                      aria-hidden="true"
                      className="badge-sparkle-twinkle absolute top-8 left-7 text-lg text-[#ffd666]"
                    >
                      ✦
                    </span>
                    <span
                      aria-hidden="true"
                      className="badge-sparkle-twinkle absolute top-4 right-9 text-sm text-[#fcacc9]"
                      style={{ animationDelay: "400ms" }}
                    >
                      ✦
                    </span>
                    <span
                      aria-hidden="true"
                      className="badge-sparkle-twinkle absolute right-6 bottom-8 text-base text-[#7ae7b8]"
                      style={{ animationDelay: "800ms" }}
                    >
                      ✦
                    </span>
                    <span
                      aria-hidden="true"
                      className="badge-sparkle-twinkle absolute bottom-10 left-9 text-xs text-[#dbbcf5]"
                      style={{ animationDelay: "1200ms" }}
                    >
                      ✦
                    </span>

                    <p className="font-[family-name:var(--font-alex-brush)] text-[22px] leading-tight text-[#dbbcf5]">
                      Congratulations
                    </p>
                    <p className="text-[20px] font-bold text-[#feffed]">
                      ยินดีด้วย!
                    </p>

                    <div className="mt-3">
                      <BadgeStampRing
                        boothNumber={phase.response.badge.number}
                        badgeImage={phase.response.badge.badgeImage}
                        alt={phase.response.badge.abbreviation}
                        size="lg"
                        animate
                      />
                    </div>
                  </div>

                  {/* Dashed Ticket Perforation Divider */}
                  <div className="relative my-1 flex w-full items-center">
                    <span
                      aria-hidden="true"
                      className="absolute -left-9 h-6 w-6 rounded-full bg-[#060a1a]"
                    />
                    <div className="w-full border-t border-dashed border-[#dbbcf5]/30" />
                    <span
                      aria-hidden="true"
                      className="absolute -right-9 h-6 w-6 rounded-full bg-[#060a1a]"
                    />
                  </div>

                  <p className="mt-3 text-xs text-[#94a3b8]">
                    ได้เหรียญตราใหม่
                  </p>
                  <h2 className="mt-0.5 text-[21px] font-bold text-[#feffed]">
                    {phase.response.badge.name}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">
                    <span className="rounded-[6px] bg-[#fcacc9] px-2.5 py-0.5 text-xs font-semibold text-[#081738]">
                      {phase.response.badge.abbreviation}
                    </span>
                    <span className="text-xs text-[#b3cee9]">
                      ได้รับ{" "}
                      {formatBadgeThaiDateTime(phase.response.badge.earnedAt)}
                    </span>
                  </div>

                  {/* 18-Star Passport Progress Box with popping newest golden star */}
                  <div className="mt-4 w-full">
                    <PassportStarTrack
                      earnedCount={earnedCount}
                      totalCount={totalCount}
                      highlightNewest
                    />
                  </div>

                  <div className="mt-5 flex w-full flex-col gap-2.5">
                    <Link
                      href={backHref}
                      className="flex h-[50px] w-full items-center justify-center rounded-[12px] bg-[#dbbcf5] text-[15px] font-semibold text-[#07274d] transition hover:opacity-90"
                    >
                      ดูเหรียญตราทั้งหมด
                    </Link>
                    <button
                      type="button"
                      onClick={handleStartCamera}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-[12px] border border-[#dbbcf5]/35 bg-[#feffed]/5 text-sm font-semibold text-[#feffed] transition hover:bg-[#feffed]/10"
                    >
                      <QrCode className="h-4 w-4" />
                      <span>สแกนบูธต่อไป</span>
                    </button>
                  </div>
                </div>
              )}

              {/* ===== B2: เคยได้แล้ว ===== */}
              {phase.response.status === "already_collected" &&
                phase.response.badge && (
                  <div className="mt-4 flex flex-col">
                    <div className="flex items-center gap-4">
                      <BadgeStampRing
                        boothNumber={phase.response.badge.number}
                        badgeImage={phase.response.badge.badgeImage}
                        alt={phase.response.badge.abbreviation}
                        size="md"
                      />
                      <div className="min-w-0 flex-1 text-left">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#10b981]/20 px-2.5 py-0.5 text-xs font-semibold text-[#6ee7b7]">
                          <Check className="h-3.5 w-3.5" />
                          อยู่ในพาสปอร์ตแล้ว
                        </span>
                        <h2 className="mt-1.5 text-xl font-bold text-[#feffed]">
                          อันนี้เก็บไปแล้ว
                        </h2>
                      </div>
                    </div>

                    <div className="my-4 w-full border-t border-dashed border-[#dbbcf5]/25" />

                    <p className="text-left text-sm leading-relaxed text-[#b3cee9]">
                      เหรียญ{" "}
                      <strong className="font-semibold text-[#feffed]">
                        {phase.response.badge.name} (
                        {phase.response.badge.abbreviation})
                      </strong>{" "}
                      ได้รับไปเมื่อ{" "}
                      {formatBadgeThaiDate(phase.response.badge.earnedAt)}{" "}
                      สแกนซ้ำไม่ได้เหรียญเพิ่มนะ ไปเก็บบูธอื่นต่อได้เลย
                    </p>

                    <div className="mt-4">
                      <PassportStarTrack
                        earnedCount={earnedCount}
                        totalCount={totalCount}
                      />
                    </div>

                    <div className="mt-5 flex w-full flex-col gap-2.5">
                      <button
                        type="button"
                        onClick={handleStartCamera}
                        className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#dbbcf5] text-[15px] font-semibold text-[#07274d] transition hover:opacity-90"
                      >
                        <QrCode className="h-4 w-4" />
                        <span>สแกนบูธอื่น</span>
                      </button>
                      <Link
                        href={backHref}
                        className="flex h-12 w-full items-center justify-center rounded-[12px] border border-[#dbbcf5]/35 bg-[#feffed]/5 text-sm font-semibold text-[#feffed] transition hover:bg-[#feffed]/10"
                      >
                        ดูเหรียญตราทั้งหมด
                      </Link>
                    </div>
                  </div>
                )}

              {/* ===== B3: รหัสใช้ไม่ได้ (invalid / inactive / unknown) ===== */}
              {(phase.response.status === "invalid" ||
                phase.response.status === "inactive" ||
                phase.response.status === "unknown") && (
                <div className="mt-5 flex flex-col text-left">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-rose-400/50 bg-rose-500/15 text-rose-300">
                      <X className="h-6 w-6" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-[#feffed]">
                        {phase.response.status === "inactive"
                          ? "บูธนี้ยังไม่เปิดให้เก็บ"
                          : "รหัสนี้ใช้ไม่ได้"}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#b3cee9]">
                        ยังไม่ได้ประทับเหรียญ ลองดูสาเหตุด้านล่าง
                      </p>
                    </div>
                  </div>

                  <ol className="mt-4 space-y-2.5 rounded-2xl border border-white/10 bg-[#0d1439]/75 p-4 text-sm text-[#feffed]">
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#dbbcf5]/20 text-xs font-bold text-[#dbbcf5]">
                        1
                      </span>
                      <span>
                        QR นี้ไม่ใช่ของงานลานเกียร์ หรือพิมพ์รหัสบูธผิด
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#dbbcf5]/20 text-xs font-bold text-[#dbbcf5]">
                        2
                      </span>
                      <span>บูธนี้ยังไม่เปิด หรือปิดแจกเหรียญไปแล้ว</span>
                    </li>
                  </ol>

                  <p className="mt-3 text-center text-xs text-[#94a3b8]">
                    ถ้าคิดว่าน่าจะผิดพลาด บอกพี่สตาฟที่บูธได้เลย
                  </p>

                  <div className="mt-5 flex w-full flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={handleStartCamera}
                      className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#dbbcf5] text-[15px] font-semibold text-[#07274d] transition hover:opacity-90"
                    >
                      <QrCode className="h-4 w-4" />
                      <span>สแกนใหม่</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenManualSheet}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-[12px] border border-[#dbbcf5]/35 bg-[#feffed]/5 text-sm font-semibold text-[#feffed] transition hover:bg-[#feffed]/10"
                    >
                      <Keyboard className="h-4 w-4" />
                      <span>พิมพ์รหัสแทน</span>
                    </button>
                  </div>
                </div>
              )}

              {/* ===== B4: ลองบ่อยเกินไป (rate_limited with circular countdown) ===== */}
              {phase.response.status === "rate_limited" && (
                <div className="mt-5 flex flex-col text-left">
                  <div className="flex items-center gap-4">
                    <div className="flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center rounded-full border-[3px] border-amber-400 bg-amber-400/10 text-center">
                      <span className="text-lg leading-none font-bold text-[#feffed]">
                        {formatCountdownClock(countdownSec)}
                      </span>
                      <span className="mt-0.5 text-[10px] text-amber-200">
                        นาที
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-xl font-bold text-[#feffed]">
                        ใจเย็นก่อนนะ
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-[#b3cee9]">
                        ลองรหัสผิดหลายครั้งติดกัน ระบบเลยพักการสแกนไว้แป๊บนึง
                      </p>
                    </div>
                  </div>

                  <div className="my-4 w-full border-t border-white/10" />

                  <p className="text-center text-xs text-[#94a3b8]">
                    ระหว่างรอ เช็ครหัสหน้าบูธให้ชัวร์ก่อน หรือถามพี่สตาฟก็ได้
                  </p>

                  <div className="mt-5 flex w-full flex-col gap-2.5">
                    <button
                      type="button"
                      disabled={countdownSec > 0}
                      onClick={handleStartCamera}
                      className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#dbbcf5] text-[15px] font-semibold text-[#07274d] transition hover:opacity-90 disabled:bg-[#2a3166] disabled:text-[#94a3b8]"
                    >
                      <Clock className="h-4 w-4" />
                      <span>
                        {countdownSec > 0
                          ? `ลองใหม่ได้ใน ${countdownSec} วินาที`
                          : "ลองสแกนใหม่อีกครั้ง"}
                      </span>
                    </button>
                    <Link
                      href={backHref}
                      className="flex h-12 w-full items-center justify-center rounded-[12px] border border-[#dbbcf5]/35 bg-[#feffed]/5 text-sm font-semibold text-[#feffed] transition hover:bg-[#feffed]/10"
                    >
                      ดูเหรียญตราระหว่างรอ
                    </Link>
                  </div>
                </div>
              )}

              {/* ===== No House ===== */}
              {phase.response.status === "no_house" && (
                <div className="mt-6 flex flex-col items-center text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#fcacc9]/15 text-[#fcacc9]">
                    <AlertCircle className="h-8 w-8" />
                  </div>
                  <h2 className="mt-4 text-xl font-bold text-[#feffed]">
                    ยังไม่ได้รับการจัดสรรบ้าน
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#b3cee9]">
                    {getBadgeScanStatusMessage("no_house")}
                  </p>
                  <Link
                    href={backHref}
                    className="mt-6 flex h-[50px] w-full items-center justify-center rounded-[12px] bg-[#dbbcf5] text-[15px] font-semibold text-[#07274d] transition hover:opacity-90"
                  >
                    กลับหน้าโปรไฟล์
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ===== B5: เชื่อมต่อไม่ได้ (Network / API Error with saved code box) ===== */}
        {phase.kind === "error" && (
          <div className="fixed inset-0 z-30 flex items-end justify-center bg-[#060a1a]/72 sm:absolute">
            <div
              ref={(node) => {
                activeDialogRef.current = node;
              }}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-labelledby="error-sheet-title"
              className="w-full max-w-[402px] rounded-t-[28px] border-t border-[#dbbcf5]/30 bg-[#171b4a] px-6 pt-3 pb-8 text-left text-[#feffed] shadow-2xl focus:outline-none"
            >
              <div className="mx-auto h-[5px] w-10 rounded-full bg-[#feffed]/30" />

              <div className="mt-5 flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#b3cee9]/35 bg-[#feffed]/10 text-[#b3cee9]">
                  <WifiOff className="h-6 w-6" />
                </div>
                <div>
                  <h2
                    id="error-sheet-title"
                    className="text-xl font-bold text-[#feffed]"
                  >
                    เชื่อมต่อไม่ได้
                  </h2>
                  <p className="mt-0.5 text-xs text-[#b3cee9]" role="alert">
                    {phase.message}
                  </p>
                </div>
              </div>

              {lastAttempt && (
                <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d1439]/80 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#94a3b8]">
                      รหัสที่สแกนได้ (จำไว้แล้ว)
                    </p>
                    <p className="mt-0.5 truncate text-lg font-bold tracking-[2px] text-[#feffed]">
                      {lastAttempt.code}
                    </p>
                  </div>
                  <span className="shrink-0 text-right text-[11px] font-medium text-amber-200">
                    ยังไม่ได้บันทึก
                  </span>
                </div>
              )}

              <p className="mt-3 text-center text-xs text-[#94a3b8]">
                {lastAttempt
                  ? "กดลองอีกครั้งได้เลย ไม่ต้องสแกนใหม่"
                  : phase.message}
              </p>

              <div className="mt-5 flex w-full flex-col gap-2.5">
                {lastAttempt && (
                  <button
                    type="button"
                    onClick={() =>
                      void submitCode(lastAttempt.code, lastAttempt.method, {
                        viaCamera: false,
                      })
                    }
                    className="flex h-[50px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#dbbcf5] text-[15px] font-semibold text-[#07274d] transition hover:opacity-90"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>ลองอีกครั้ง</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleStartCamera}
                  className="flex h-12 w-full items-center justify-center rounded-[12px] border border-[#dbbcf5]/35 bg-[#feffed]/5 text-sm font-semibold text-[#feffed] transition hover:bg-[#feffed]/10"
                >
                  ยกเลิก
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===== 4-Item Floating Bottom Navigation Bar (Profile active) ===== */}
        <nav
          aria-label="เมนูหลัก"
          className="absolute right-4 bottom-6 left-4 z-20 flex h-16 items-center justify-between gap-1 rounded-full border-[3px] border-[#3f3f95] bg-[#feffed]/85 px-1.5 backdrop-blur-md"
        >
          <Link
            href="/games"
            className="flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[26px] text-[#3f3f95] transition hover:bg-[#3f3f95]/10"
          >
            <Gamepad2 className="h-5 w-5" />
            <span className="text-[11px] font-semibold">Game</span>
          </Link>
          <Link
            href="/"
            className="flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[26px] text-[#3f3f95] transition hover:bg-[#3f3f95]/10"
          >
            <Home className="h-5 w-5" />
            <span className="text-[11px] font-semibold">Home</span>
          </Link>
          <Link
            href="/board"
            className="flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[26px] text-[#3f3f95] transition hover:bg-[#3f3f95]/10"
          >
            <Star className="h-5 w-5" />
            <span className="text-[11px] font-semibold">Board</span>
          </Link>
          <Link
            href="/profile"
            aria-current="true"
            className="flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[26px] bg-[#3f3f95] text-[#feffed] transition hover:opacity-95"
          >
            <User className="h-5 w-5" />
            <span className="text-[11px] font-semibold">Profile</span>
          </Link>
        </nav>
      </main>
    </div>
  );
}
