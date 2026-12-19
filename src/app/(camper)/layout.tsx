import type { ReactNode } from "react";
import { OnboardingGate } from "@/components/auth/OnboardingGate";

/**
 * Camper app shell. The public landing page doubles as the camper home;
 * incomplete campers are redirected to `/setup`.
 */
export default function CamperLayout({ children }: { children: ReactNode }) {
  return <OnboardingGate>{children}</OnboardingGate>;
}
