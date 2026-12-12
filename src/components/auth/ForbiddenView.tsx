"use client";

import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonClassName } from "@/components/ui/Button";
import { AUTH_ROUTES } from "@/config/routes";
import { useAuth } from "@/hooks/useAuth";
import { LogoutDialog } from "./LogoutDialog";

/**
 * Client view for `/403` (IT-01-FE-05).
 * Adapts navigation actions to the viewer's current role and lets signed-in
 * users sign out if they need to switch accounts.
 *
 * Styled from project design tokens until UXUI-03 frames are finalized.
 */
export function ForbiddenView() {
  const { role, status } = useAuth();
  const [logoutOpen, setLogoutOpen] = useState(false);

  const primaryHref =
    role === "admin"
      ? AUTH_ROUTES.adminHome
      : status === "authenticated"
        ? AUTH_ROUTES.camperHome
        : AUTH_ROUTES.camperLogin;

  const primaryLabel =
    role === "admin"
      ? "กลับแดชบอร์ดแอดมิน"
      : status === "authenticated"
        ? "กลับหน้าหลัก"
        : "ไปหน้าเข้าสู่ระบบ";

  return (
    <main className="bg-plain-cream text-background-900 flex min-h-dvh flex-1 flex-col items-center justify-center px-6 py-12">
      <div className="flex w-full max-w-md flex-col items-center text-center">
        <div className="bg-status-error/10 text-status-error mb-6 flex size-16 items-center justify-center rounded-full">
          <ShieldAlert className="size-8" aria-hidden />
        </div>

        <p className="text-en-h2 text-plain-lavender">403</p>
        <h1 className="text-th-h1 mt-2">คุณไม่มีสิทธิ์เข้าถึงหน้านี้</h1>
        <p className="text-body text-background-900/75 mt-3">
          บัญชีของคุณไม่สามารถเปิดใช้งานหน้านี้ได้ หากคิดว่าเป็นข้อผิดพลาด
          กรุณาตรวจสอบบัญชีที่เข้าสู่ระบบอีกครั้ง
        </p>

        <div className="mt-8 flex w-full flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href={primaryHref}
            className={buttonClassName({
              variant: "navy",
              size: "md",
              className: "w-full sm:w-auto",
            })}
          >
            {primaryLabel}
          </Link>

          {status === "authenticated" ? (
            <Button
              variant="ctaCream"
              size="md"
              onClick={() => setLogoutOpen(true)}
              className="border-background-900/15 w-full border sm:w-auto"
            >
              ออกจากระบบ
            </Button>
          ) : (
            <Link
              href={AUTH_ROUTES.camperHome}
              className={buttonClassName({
                variant: "ctaCream",
                size: "md",
                className: "border-background-900/15 w-full border sm:w-auto",
              })}
            >
              กลับหน้าหลัก
            </Link>
          )}
        </div>
      </div>

      <LogoutDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
    </main>
  );
}
