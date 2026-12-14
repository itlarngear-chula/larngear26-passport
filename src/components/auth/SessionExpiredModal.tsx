"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { authQueryKey } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/Button";
import { AUTH_ROUTES } from "@/config/routes";
import { useAuth } from "@/hooks/useAuth";
import {
  resolveSessionExpiredLoginPath,
  subscribeSessionExpired,
} from "@/lib/auth/session-expiry";
import type { Role } from "@/lib/auth/types";
import { useDialogFocusTrap } from "./useDialogFocusTrap";

function SessionExpiredIcon() {
  return (
    <svg
      width="58"
      height="58"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden
      className="mb-3"
    >
      <circle
        cx="19"
        cy="21"
        r="13.5"
        fill="#FFD8AF"
        stroke="#E07B18"
        strokeWidth="2.5"
      />
      <path
        d="M19 13.5V21L24 23.8"
        stroke="#081738"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="30"
        cy="11"
        r="6"
        fill="#F43F5E"
        stroke="#FEFFED"
        strokeWidth="2"
      />
      <path
        d="M30 8.4V11.3"
        stroke="#FEFFED"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="30" cy="13.8" r="1.1" fill="#FEFFED" />
    </svg>
  );
}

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

  return (
    <div
      className="bg-background-900/60 fixed inset-0 z-50 flex items-center justify-center px-6 backdrop-blur-xs"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
      aria-describedby="session-expired-desc"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="bg-plain-cream text-background-900 border-background-900/10 w-full max-w-sm rounded-2xl border p-6 shadow-xl outline-none"
      >
        <div className="flex flex-col items-center text-center">
          <SessionExpiredIcon />

          <h2 id="session-expired-title" className="text-th-h2">
            เซสชันหมดอายุแล้ว
          </h2>
          <p
            id="session-expired-desc"
            className="text-body text-background-900/75 mt-2"
          >
            กรุณาเข้าสู่ระบบใหม่อีกครั้ง
          </p>

          <Button
            variant="navy"
            size="md"
            onClick={handleRelogin}
            className="mt-6 w-full"
          >
            เข้าสู่ระบบอีกครั้ง
          </Button>
        </div>
      </div>
    </div>
  );
}
