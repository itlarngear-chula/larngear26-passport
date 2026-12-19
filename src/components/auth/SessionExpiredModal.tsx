"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { authQueryKey } from "@/components/providers/AuthProvider";
import { LogIn } from "lucide-react";
import { SleepyMascotArt } from "@/components/errors/ErrorArt";
import { errorActionClass } from "@/components/errors/ErrorScreen";
import { AUTH_ROUTES } from "@/config/routes";
import { useAuth } from "@/hooks/useAuth";
import {
  resolveSessionExpiredLoginPath,
  subscribeSessionExpired,
} from "@/lib/auth/session-expiry";
import type { Role } from "@/lib/auth/types";
import { useDialogFocusTrap } from "./useDialogFocusTrap";

/**
 * Global session-expired modal (IT-01-FE-05).
 *
 * Triggered whenever `/api/auth/me` or any API query/mutation fails with
 * `SESSION_EXPIRED`. Clears cached client data and redirects to the
 * appropriate login screen (`/login` or `/admin/login`) with `returnTo`.
 */
export function SessionExpiredModal() {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { role, error } = useAuth();

  const [triggered, setTriggered] = useState(false);
  const [prevResetKey, setPrevResetKey] = useState<string>("");
  const lastRoleRef = useRef<Role | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const isOnLoginPage =
    pathname === AUTH_ROUTES.camperLogin || pathname === AUTH_ROUTES.adminLogin;

  // Reset any stale triggered flag when entering a login page or establishing a
  // fresh authenticated session without calling setState inside an effect.
  const resetKey = `${isOnLoginPage ? "login" : "app"}:${role ?? "none"}:${error?.code ?? "ok"}`;
  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    if (
      triggered &&
      (isOnLoginPage || (role !== null && error?.code !== "SESSION_EXPIRED"))
    ) {
      setTriggered(false);
    }
  }

  useEffect(() => {
    if (role) lastRoleRef.current = role;
  }, [role]);

  useEffect(() => {
    return subscribeSessionExpired(() => {
      setTriggered(true);
    });
  }, []);

  const isOpen =
    !isOnLoginPage && (triggered || error?.code === "SESSION_EXPIRED");

  useDialogFocusTrap(panelRef, isOpen);

  const handleRelogin = useCallback(() => {
    const search = typeof window !== "undefined" ? window.location.search : "";
    const target = resolveSessionExpiredLoginPath(
      pathname,
      search,
      lastRoleRef.current ?? role,
    );

    setTriggered(false);
    queryClient.removeQueries({
      predicate: (q) => q.queryKey[0] !== authQueryKey[0],
    });
    queryClient.setQueryData(authQueryKey, null);
    router.replace(target);
  }, [pathname, queryClient, role, router]);

  if (!isOpen) return null;

  // Full-screen takeover in the "swirl" error style (Error pages design).
  return (
    <div
      className="bg-plain-cream text-background-900 fixed inset-0 z-50 overflow-y-auto bg-[url(/images/login-bg.png)] bg-cover bg-center"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
      aria-describedby="session-expired-desc"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pt-[68px] pb-10 font-sans outline-none"
      >
        <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6 text-center">
          <SleepyMascotArt />
          <div className="flex flex-col items-center gap-2.5">
            <h2
              id="session-expired-title"
              className="error-sticker text-plain-lavender text-[2rem] leading-normal font-bold"
            >
              หมดเวลาเข้าสู่ระบบ
            </h2>
            <p
              id="session-expired-desc"
              className="bg-plain-cream/90 max-w-[300px] rounded-2xl px-4 py-3 text-[0.9375rem] leading-relaxed"
            >
              เพื่อความปลอดภัย ระบบออกจากบัญชีให้อัตโนมัติ เข้าสู่ระบบใหม่ได้เลย
              ข้อมูลทั้งหมดยังอยู่ครบ
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRelogin}
          className={errorActionClass("swirl", "primary")}
        >
          <LogIn aria-hidden="true" />
          เข้าสู่ระบบอีกครั้ง
        </button>
      </div>
    </div>
  );
}
