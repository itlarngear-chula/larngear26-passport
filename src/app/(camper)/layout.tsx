import type { ReactNode } from "react";
import { OnboardingGate } from "@/components/auth/OnboardingGate";

/**
 * Camper app shell. Every page in this group waits for OnboardingGate:
 * a camper who hasn't finished setup only ever sees /setup.
 */
export default function CamperLayout({ children }: { children: ReactNode }) {
  return <OnboardingGate>{children}</OnboardingGate>;
}
