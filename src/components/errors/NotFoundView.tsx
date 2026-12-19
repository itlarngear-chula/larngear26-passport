"use client";

import { ChevronLeft, House } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AUTH_ROUTES } from "@/config/routes";
import { LostMascotArt } from "./ErrorArt";
import { ErrorScreen, errorActionClass } from "./ErrorScreen";

/** `/not-found` and any notFound() call (404). */
export function NotFoundView() {
  const router = useRouter();

  return (
    <ErrorScreen
      tone="cosmos"
      code="404"
      title="หลงทางในอวกาศซะแล้ว"
      description="หน้านี้ไม่มีอยู่ในพาสปอร์ตของน้อง ลิงก์อาจพิมพ์ผิดหรือถูกย้ายไปแล้ว กลับไปตั้งหลักที่หน้าหลักกันก่อนนะ"
      art={<LostMascotArt />}
      topLeft={
        <button
          type="button"
          aria-label="ย้อนกลับ"
          onClick={() => router.back()}
          className="bg-plain-cream/10 border-plain-lavender/35 text-plain-cream hover:bg-plain-cream/20 focus-visible:outline-neon-cyan flex size-11 items-center justify-center rounded-full border focus-visible:outline-2"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
      }
      actions={
        <>
          <Link
            href={AUTH_ROUTES.camperHome}
            className={errorActionClass("cosmos", "primary")}
          >
            <House aria-hidden="true" />
            กลับหน้าหลัก
          </Link>
          <button
            type="button"
            onClick={() => router.back()}
            className={errorActionClass("cosmos", "secondary")}
          >
            ย้อนกลับหน้าก่อน
          </button>
        </>
      }
    />
  );
}
