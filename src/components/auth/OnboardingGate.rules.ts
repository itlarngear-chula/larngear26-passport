/**
 * OnboardingGate's decision, without React, so it can be unit tested.
 * Signed-out users are the route proxy's job (IT-01-FE-04); this only
 * decides between /setup and the rest of the camper app.
 */

export const SETUP_PATH = "/setup";
export const HOME_PATH = "/";

export type GateInput = {
  pathname: string;
  authStatus: "loading" | "authenticated" | "unauthenticated";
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

  // Guests and admins have no onboarding: leave other pages to the proxy,
  // but /setup only makes sense for a camper.
  if (!input.isCamper)
    return onSetup ? { type: "redirect", to: HOME_PATH } : { type: "render" };

  // Fail closed: never show a camper page before we know setup is done.
  if (input.profile.status === "pending") return { type: "wait" };
  if (input.profile.status === "error") return { type: "error" };

  const done = input.profile.onboardingCompleted;
  if (!done && !onSetup) return { type: "redirect", to: SETUP_PATH };
  if (done && onSetup) return { type: "redirect", to: HOME_PATH };
  return { type: "render" };
}
