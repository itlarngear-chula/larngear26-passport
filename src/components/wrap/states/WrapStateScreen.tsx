"use client";

import Link from "next/link";
import { ConstellationSvg } from "@/components/wrap/illustrations/WrapIllustrations";
import type { HouseTheme } from "@/types/wrap";
import { getWrapErrorMessage } from "@/types/wrap";

export type WrapStateKind =
  "loading" | "not_open" | "not_published" | "no_house" | "error";

export interface WrapStateScreenProps {
  kind: WrapStateKind;
  theme: HouseTheme;
  opensAt?: string | null;
  error?: unknown;
  onRetry?: () => void;
}

function formatThaiOpenDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return new Intl.DateTimeFormat("th-TH", {
      dateStyle: "long",
      timeStyle: "short",
    }).format(parsed);
  } catch {
    return iso;
  }
}

export function WrapStateScreen({
  kind,
  theme,
  opensAt,
  error,
  onRetry,
}: WrapStateScreenProps) {
  const formattedOpenDate = formatThaiOpenDate(opensAt);

  if (kind === "loading") {
    return (
      <main
        className="flex min-h-dvh flex-col items-center justify-center px-6 text-center"
        style={{ backgroundColor: theme.background, color: theme.text }}
        role="status"
        aria-live="polite"
      >
        <div
          className="h-14 w-14 animate-spin rounded-full border-4 border-white/20"
          style={{ borderTopColor: theme.accentPrimary }}
        />
        <p className="text-th-h3 mt-5 font-semibold">
          กำลังเตรียมเรื่องราว LARNGEAR 26 WRAP…
        </p>
      </main>
    );
  }

  let title = "";
  let description = "";

  if (kind === "not_open") {
    title = "LARNGEAR 26 WRAP ยังไม่เปิดให้เข้าชม";
    description = formattedOpenDate
      ? `อดใจรออีกนิดนะ เปิดให้ชมพร้อมกันวันที่ ${formattedOpenDate}`
      : "อดใจรออีกนิดนะ พี่ ๆ กำลังเตรียมเปิดเรื่องราวค่ายให้ทุกคนเร็ว ๆ นี้";
  } else if (kind === "not_published") {
    title = `Wrap ของบ้าน${theme.houseName} กำลังจัดเตรียมอยู่`;
    description =
      "เรื่องราวของบ้านเรายังไม่เผยแพร่ กรุณากลับมาเช็กใหม่อีกครั้งเร็ว ๆ นี้นะ";
  } else if (kind === "no_house") {
    title = "ยังไม่ได้รับการจัดสรรบ้าน";
    description =
      "บัญชีของคุณยังไม่ได้ผูกกับบ้านในค่าย กรุณาติดต่อพี่สตาฟเพื่อตรวจสอบข้อมูลนะ";
  } else {
    title = "ไม่สามารถโหลด LG Wrap ได้";
    description = getWrapErrorMessage(error);
  }

  return (
    <main
      className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-6 py-12 text-center"
      style={{ backgroundColor: theme.background, color: theme.text }}
    >
      <div className="relative z-10 flex w-full max-w-sm flex-col items-center">
        <ConstellationSvg className="mb-6 w-full max-w-[260px] opacity-85" />

        <h1 className="text-th-h1 font-bold">{title}</h1>
        <p className="text-body-lg mt-3 leading-relaxed opacity-80">
          {description}
        </p>

        <div className="mt-8 flex w-full flex-col gap-3">
          {(kind === "error" ||
            kind === "not_open" ||
            kind === "not_published") &&
            onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="text-button-lg w-full rounded-full px-6 py-3 font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: theme.accentPrimary,
                  color: theme.background,
                }}
              >
                {kind === "error" ? "ลองใหม่อีกครั้ง" : "ลองรีเฟรช"}
              </button>
            )}

          <Link
            href="/"
            className="text-button-lg inline-flex w-full items-center justify-center rounded-full bg-white/15 px-6 py-3 font-semibold transition hover:bg-white/25"
          >
            กลับหน้าหลัก
          </Link>
        </div>
      </div>
    </main>
  );
}
