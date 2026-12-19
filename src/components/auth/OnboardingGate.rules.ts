import { AUTH_ROUTES, buildLoginRedirectPath } from "@/config/routes";

/**
 * OnboardingGate's decision, without React, so it can be unit tested.
 * The proxy handles real sessions; these decisions also cover mock auth.
 */

export const LANDING_PATH = "/";
export const SETUP_PATH = "/setup";
export const HOME_PATH = AUTH_ROUTES.camperHome;

export type GateInput = {
  pathname: string;
  authStatus: "loading" | "authenticated" | "unauthenticated";
  authError?: boolean;
  isCamper: boolean;
  /** The camper's profile query; ignored when not a camper. */
  profile:
    | { status: "pending" }
    | { status: "error" }
    | { status: "success"; onboardingCompleted: boolean };
};

export type GateDecision =
  | { type: "render" }
  /** Still loading: show a placeholder, not the page. */
  | { type: "wait" }
  /** Can't tell if onboarding is done: show an error with retry. */
  | { type: "error" }
  | { type: "redirect"; to: string };

export function isSetupPath(pathname: string): boolean {
  return pathname === SETUP_PATH || pathname.startsWith(`${SETUP_PATH}/`);
}

export function decideOnboardingGate(input: GateInput): GateDecision {
  const onSetup = isSetupPath(input.pathname);

  if (input.authStatus === "loading") return { type: "wait" };

  if (input.authStatus === "unauthenticated") {
    // The landing page stays public when auth lookup fails or expires.
    if (input.pathname === LANDING_PATH) return { type: "render" };
    if (input.authError) return { type: "error" };
    return {
      type: "redirect",
      to: buildLoginRedirectPath("camper", input.pathname),
    };
  }

  if (!input.isCamper) {
    return { type: "redirect", to: AUTH_ROUTES.forbidden };
  }

  // Fail closed: never show a camper page before we know setup is done.
  if (input.profile.status === "pending") return { type: "wait" };
  if (input.profile.status === "error") return { type: "error" };

  const done = input.profile.onboardingCompleted;
  if (!done && !onSetup) return { type: "redirect", to: SETUP_PATH };
  if (done && onSetup) {
    return { type: "redirect", to: HOME_PATH };
  }
  return { type: "render" };
}
