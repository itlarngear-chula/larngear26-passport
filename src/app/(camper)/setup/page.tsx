import type { Metadata } from "next";
import { SetupFlow } from "@/components/setup/SetupFlow";

export const metadata: Metadata = {
  title: "ตั้งค่าโปรไฟล์ | LG26 Passport",
};

/**
 * First-time setup (IT-02-FE-03). OnboardingGate in the (camper) layout
 * sends unfinished campers here and finished ones away.
 */
export default function SetupPage() {
  return (
    <main className="bg-plain-cream relative flex min-h-dvh flex-1 flex-col">
      <SetupFlow />
    </main>
  );
}
