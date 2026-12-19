"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LockedDoorArt } from "@/components/errors/ErrorArt";
import { ErrorScreen, errorActionClass } from "@/components/errors/ErrorScreen";
import { AUTH_ROUTES } from "@/config/routes";
import { useAuth } from "@/hooks/useAuth";
import { LogoutDialog } from "./LogoutDialog";

/**
 * Client view for `/403` (IT-01-FE-05).
 * Adapts navigation actions to the viewer's current role and lets signed-in
 * users sign out if they need to switch accounts. Shows who is signed in,
 * since "wrong account" is the usual reason for landing here.
 */
export function ForbiddenView() {
  const { user, role, status } = useAuth();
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

  const accountName =
    user?.role === "camper"
      ? [user.nickname ?? user.firstName, user.lgId].filter(Boolean).join(" · ")
      : user?.role === "admin"
        ? "ผู้ดูแลระบบ"
        : null;

  return (
    <>
      <ErrorScreen
        tone="cosmos"
        code="403"
        title="ประตูนี้ยังไม่เปิดให้"
        description="บัญชีที่ใช้อยู่เข้าหน้านี้ไม่ได้ ถ้าคิดว่าผิดพลาด ลองออกจากระบบแล้วเข้าใหม่ด้วยบัญชีที่ถูกต้อง"
        art={<LockedDoorArt />}
        extra={
          accountName && (
            <div className="bg-plain-cream/8 border-plain-lavender/30 flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left">
              <span
                aria-hidden="true"
                className="bg-plain-lavender text-background-900 flex size-8 items-center justify-center rounded-full text-[0.8125rem] font-bold"
              >
                {accountName.charAt(0).toUpperCase()}
              </span>
              <span className="flex flex-col">
                <span className="text-plain-cream/70 text-xs">
                  เข้าสู่ระบบในชื่อ
                </span>
                <span className="text-sm font-semibold">{accountName}</span>
              </span>
            </div>
          )
        }
        actions={
          <>
            <Link
              href={primaryHref}
              className={errorActionClass("cosmos", "primary")}
            >
              {primaryLabel}
            </Link>
            {status === "authenticated" ? (
              <button
                type="button"
                onClick={() => setLogoutOpen(true)}
                className={errorActionClass("cosmos", "danger")}
              >
                <LogOut aria-hidden="true" />
                ออกจากระบบ
              </button>
            ) : (
              <Link
                href={AUTH_ROUTES.camperHome}
                className={errorActionClass("cosmos", "secondary")}
              >
                กลับหน้าหลัก
              </Link>
            )}
          </>
        }
      />
      <LogoutDialog open={logoutOpen} onOpenChange={setLogoutOpen} />
    </>
  );
}
