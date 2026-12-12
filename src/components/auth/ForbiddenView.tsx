"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, buttonClassName } from "@/components/ui/Button";
import { AUTH_ROUTES } from "@/config/routes";
import { useAuth } from "@/hooks/useAuth";
import { LogoutDialog } from "./LogoutDialog";

function ForbiddenIcon() {
  return (
    <svg
      width="68"
      height="68"
      viewBox="0 0 42 42"
      fill="none"
      aria-hidden
      className="mb-4"
    >
      <path
        d="M21 4L34 9.5V20.5C34 28.8 28.4 35.6 21 38C13.6 35.6 8 28.8 8 20.5V9.5L21 4Z"
        fill="#FDD3EB"
        stroke="#F43F5E"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <rect x="15.5" y="19.5" width="11" height="8.5" rx="2.5" fill="#F43F5E" />
      <path
        d="M17.5 19.5V16.8C17.5 14.87 19.07 13.3 21 13.3C22.93 13.3 24.5 14.87 24.5 16.8V19.5"
        stroke="#F43F5E"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="21" cy="23.7" r="1.4" fill="#FEFFED" />
    </svg>
  );
}

/**
 * Client view for `/403` (IT-01-FE-05).
 * Adapts navigation actions to the viewer's current role and lets signed-in
 * users sign out if they need to switch accounts.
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
        <ForbiddenIcon />

        <p className="text-en-display text-background-400">403</p>
        <h1 className="text-th-h1 mt-2">คุณไม่มีสิทธิ์เข้าถึงหน้านี้</h1>
        <p className="text-body text-background-900/75 mt-2">
          บัญชีของคุณไม่มีสิทธิ์เข้าถึงหน้านี้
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
              className="border-background-900/20 w-full border sm:w-auto"
            >
              ออกจากระบบ
            </Button>
          ) : (
            <Link
              href={AUTH_ROUTES.camperHome}
              className={buttonClassName({
                variant: "ctaCream",
                size: "md",
                className: "border-background-900/20 w-full border sm:w-auto",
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
