"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useRef } from "react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { JammedGearsArt, OfflineArt } from "./ErrorArt";
import { ErrorScreen, errorActionClass } from "./ErrorScreen";

type AppErrorViewProps = {
  error: Error & { digest?: string };
  /** Re-renders the segment that failed. */
  reset: () => void;
};

/**
 * Body of `error.tsx` and `global-error.tsx`. Shows the offline screen when
 * the device has no connection (the usual cause of a failed load at camp),
 * otherwise the 500 screen with Next's error digest as a reference code
 * campers can read out to staff.
 *
 * Links are plain <a> on purpose: after a crash a full page load is the
 * safest way home, and global-error renders outside the app's providers.
 */
export function AppErrorView({ error, reset }: AppErrorViewProps) {
  const online = useOnlineStatus();

  useEffect(() => {
    console.error(error);
  }, [error]);

  // Coming back online after failing offline: retry without a tap.
  const wasOffline = useRef(false);
  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      return;
    }
    if (wasOffline.current) {
      wasOffline.current = false;
      reset();
    }
  }, [online, reset]);

  if (!online) {
    return (
      <ErrorScreen
        tone="swirl"
        title="สัญญาณหลุดชั่วคราว"
        description="ตอนนี้เครื่องของน้องออฟไลน์อยู่ เช็กเน็ตมือถือหรือ Wi-Fi ของค่ายแล้วลองใหม่ หน้าที่เคยเปิดไว้แล้วยังดูได้ตามปกติ"
        art={<OfflineArt />}
        extra={
          <p
            role="status"
            className="bg-background-900 text-plain-cream flex items-center gap-2 rounded-full px-3.5 py-2 text-[0.8125rem] font-semibold"
          >
            <span className="bg-neon-yellow size-2 rounded-full" />
            จะลองใหม่ให้อัตโนมัติเมื่อกลับมาออนไลน์
          </p>
        }
        actions={
          <button
            type="button"
            onClick={reset}
            className={errorActionClass("swirl", "primary")}
          >
            <RotateCw aria-hidden="true" />
            ลองเชื่อมต่อใหม่
          </button>
        }
      />
    );
  }

  return (
    <ErrorScreen
      tone="cosmos"
      code="500"
      title="เฟืองสะดุดนิดหน่อย"
      description="ระบบฝั่งเรามีปัญหาชั่วคราว ไม่ใช่ความผิดของน้องเลย รอสักครู่แล้วลองใหม่อีกครั้งนะ"
      art={<JammedGearsArt />}
      extra={
        error.digest && (
          <p className="bg-plain-cream/8 border-plain-lavender/30 text-plain-cream/85 flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[0.8125rem]">
            รหัสอ้างอิง
            <code className="text-neon-cyan font-mono">{error.digest}</code>
          </p>
        )
      }
      actions={
        <>
          <button
            type="button"
            onClick={reset}
            className={errorActionClass("cosmos", "primary")}
          >
            <RotateCw aria-hidden="true" />
            ลองอีกครั้ง
          </button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- full reload after a crash, see above */}
          <a href="/" className={errorActionClass("cosmos", "secondary")}>
            กลับหน้าหลัก
          </a>
        </>
      }
      footnote={
        error.digest
          ? "ยังเป็นอยู่? แจ้งพี่สตาฟพร้อมรหัสอ้างอิงด้านบนได้เลย"
          : "ยังเป็นอยู่? แจ้งพี่สตาฟได้เลย"
      }
    />
  );
}
