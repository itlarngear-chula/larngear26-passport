"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ClockAlert } from "lucide-react";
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

/**
 * Global session-expired modal (IT-01-FE-05).
 *
 * Triggered whenever `/api/auth/me` or any API query/mutation fails with
 * `SESSION_EXPIRED`. Clears cached client data and redirects to the
 * appropriate login screen (`/login` or `/admin/login`) with `returnTo`.
 *
 * Styled from project design tokens until UXUI-03 frames are finalized.
 */
export function SessionExpiredModal() {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { role, error } = useAuth();

  const [triggered, setTriggered] = useState(false);
  const lastRoleRef = useRef<Role | null>(null);

  useEffect(() => {
    if (role) lastRoleRef.current = role;
  }, [role]);

  useEffect(() => {
    return subscribeSessionExpired(() => {
      setTriggered(true);
    });
  }, []);

  const isOnLoginPage =
    pathname === AUTH_ROUTES.camperLogin || pathname === AUTH_ROUTES.adminLogin;

  const isOpen =
    !isOnLoginPage && (triggered || error?.code === "SESSION_EXPIRED");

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
      <div className="bg-plain-cream text-background-900 border-background-900/10 w-full max-w-sm rounded-2xl border p-6 shadow-xl">
        <div className="flex flex-col items-center text-center">
          <div className="bg-status-error/10 text-status-error mb-4 flex size-12 items-center justify-center rounded-full">
            <ClockAlert className="size-6" aria-hidden />
          </div>

          <h2 id="session-expired-title" className="text-th-h2">
            เซสชันหมดอายุแล้ว
          </h2>
          <p
            id="session-expired-desc"
            className="text-body text-background-900/75 mt-2"
          >
            เพื่อความปลอดภัย กรุณาเข้าสู่ระบบใหม่อีกครั้งเพื่อใช้งานต่อ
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
