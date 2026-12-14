"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { getErrorMessage } from "@/lib/auth/errors";
import { resolveLogoutRedirectPath } from "@/lib/auth/session-expiry";
import { useDialogFocusTrap } from "./useDialogFocusTrap";

export type LogoutDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLoggedOut?: () => void;
};

function LogoutIcon() {
  return (
    <svg
      width="58"
      height="58"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden
      className="mb-3"
    >
      <path
        d="M22 12V9.5C22 7.57 20.43 6 18.5 6H10.5C8.57 6 7 7.57 7 9.5V30.5C7 32.43 8.57 34 10.5 34H18.5C20.43 34 22 32.43 22 30.5V28"
        fill="#DBBCF5"
        fillOpacity="0.55"
        stroke="#3F3F95"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17 20H33"
        stroke="#07274D"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M27.5 14.5L33 20L27.5 25.5"
        stroke="#07274D"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Reusable logout confirmation dialog (IT-01-FE-05).
 *
 * Calls `useAuth().logout()` (wired to `POST /api/auth/logout`), clears
 * client state, shows feedback, and redirects to `/login` or `/admin/login`.
 */
export function LogoutDialog({
  open,
  onOpenChange,
  onLoggedOut,
}: LogoutDialogProps) {
  const router = useRouter();
  const { role, logout, isLoggingOut } = useAuth();
  const panelRef = useRef<HTMLDivElement | null>(null);

  useDialogFocusTrap(panelRef, open);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isLoggingOut) {
        onOpenChange(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isLoggingOut, onOpenChange]);

  if (!open) return null;

  async function handleConfirm() {
    const redirectTo = resolveLogoutRedirectPath(role);
    try {
      await logout();
      toast.success("ออกจากระบบเรียบร้อยแล้ว");
      onOpenChange(false);
      onLoggedOut?.();
      router.replace(redirectTo);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }

  return (
    <div
      className="bg-background-900/60 fixed inset-0 z-50 flex items-center justify-center px-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-dialog-title"
      aria-describedby="logout-dialog-desc"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isLoggingOut) {
          onOpenChange(false);
        }
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="bg-plain-cream text-background-900 border-background-900/10 w-full max-w-sm rounded-2xl border p-6 shadow-xl outline-none"
      >
        <div className="flex flex-col items-center text-center">
          <LogoutIcon />

          <h2 id="logout-dialog-title" className="text-th-h2">
            ยืนยันการออกจากระบบ
          </h2>
          <p
            id="logout-dialog-desc"
            className="text-body text-background-900/75 mt-2"
          >
            ต้องการออกจากระบบใช่ไหม
          </p>

          <div className="mt-6 flex w-full gap-3">
            <Button
              variant="ctaCream"
              size="md"
              disabled={isLoggingOut}
              onClick={() => onOpenChange(false)}
              className="border-background-900/20 flex-1 border"
            >
              ยกเลิก
            </Button>
            <Button
              variant="navy"
              size="md"
              disabled={isLoggingOut}
              onClick={handleConfirm}
              className="flex-1"
            >
              {isLoggingOut ? "กำลังออก…" : "ออกจากระบบ"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
