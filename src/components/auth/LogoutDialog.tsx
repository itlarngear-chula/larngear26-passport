"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { getErrorMessage } from "@/lib/auth/errors";
import { resolveLogoutRedirectPath } from "@/lib/auth/session-expiry";

export type LogoutDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLoggedOut?: () => void;
};

/**
 * Reusable logout confirmation dialog (IT-01-FE-05).
 *
 * Calls `useAuth().logout()` (wired to `POST /api/auth/logout`), clears
 * client state, shows feedback, and redirects to `/login` or `/admin/login`.
 *
 * Styled from project design tokens until UXUI-03 frames are finalized.
 */
export function LogoutDialog({
  open,
  onOpenChange,
  onLoggedOut,
}: LogoutDialogProps) {
  const router = useRouter();
  const { role, logout, isLoggingOut } = useAuth();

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
    } catch (err) {
      // AuthProvider clears client state in onSettled even on server failure.
      toast.error(getErrorMessage(err));
    } finally {
      onOpenChange(false);
      onLoggedOut?.();
      router.replace(redirectTo);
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
      <div className="bg-plain-cream text-background-900 border-background-900/10 w-full max-w-sm rounded-2xl border p-6 shadow-xl">
        <div className="flex flex-col items-center text-center">
          <div className="bg-background-900/10 text-background-900 mb-4 flex size-12 items-center justify-center rounded-full">
            <LogOut className="size-6" aria-hidden />
          </div>

          <h2 id="logout-dialog-title" className="text-th-h2">
            ยืนยันการออกจากระบบ
          </h2>
          <p
            id="logout-dialog-desc"
            className="text-body text-background-900/75 mt-2"
          >
            คุณต้องการออกจากระบบใช่หรือไม่?
          </p>

          <div className="mt-6 flex w-full gap-3">
            <Button
              variant="ctaCream"
              size="md"
              disabled={isLoggingOut}
              onClick={() => onOpenChange(false)}
              className="border-background-900/15 flex-1 border"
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
