"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { useIsCamper, useProfile } from "@/hooks/useProfile";
import { useAuth } from "@/hooks/useAuth";
import { getApiErrorMessage } from "@/lib/api/request";
import { getErrorMessage } from "@/lib/auth/errors";
import { decideOnboardingGate, type GateInput } from "./OnboardingGate.rules";

/** Full-height placeholder while the gate decides (no flash of the page). */
export function GateStatus({ children }: { children: ReactNode }) {
  return (
    <main className="bg-plain-cream text-body text-background-900 flex min-h-dvh flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      {children}
    </main>
  );
}

/**
 * Wraps the camper app (app/(camper)/layout.tsx). A camper who hasn't
 * finished setup is sent to /setup from every camper page; one who has
 * is sent away from /setup. Pages render only once that is known.
 */
export function OnboardingGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const auth = useAuth();
  const { status } = auth;
  const isCamper = useIsCamper();
  const profile = useProfile();

  const profileState: GateInput["profile"] = profile.data
    ? {
        status: "success",
        onboardingCompleted: profile.data.profile.onboardingCompleted,
      }
    : profile.isError
      ? { status: "error" }
      : { status: "pending" };

  const decision = decideOnboardingGate({
    pathname,
    authStatus: status,
    authError: Boolean(auth.error),
    isCamper,
    profile: profileState,
  });
  const redirectTo = decision.type === "redirect" ? decision.to : null;

  useEffect(() => {
    // replace: Back must not return to a page the camper can't stay on.
    if (redirectTo) router.replace(redirectTo);
  }, [redirectTo, router]);

  if (decision.type === "render") return children;

  if (decision.type === "error") {
    const authError = status === "unauthenticated" ? auth.error : null;
    return (
      <GateStatus>
        <p role="alert">
          {authError
            ? getErrorMessage(authError)
            : getApiErrorMessage(profile.error)}
        </p>
        <Button
          size="sm"
          onClick={() => void (authError ? auth.refresh() : profile.refetch())}
          disabled={!authError && profile.isFetching}
        >
          {!authError && profile.isFetching ? "กำลังโหลด…" : "ลองอีกครั้ง"}
        </Button>
      </GateStatus>
    );
  }

  return (
    <GateStatus>
      <p role="status">กำลังโหลด…</p>
    </GateStatus>
  );
}
