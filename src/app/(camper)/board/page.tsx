import type { Metadata } from "next";
import { BoardScreen } from "@/components/messages/BoardScreen";

export const metadata: Metadata = {
  title: "ต้นคริสต์มาส | LG26 Passport",
};

/**
 * Camper Message Board (IT-03-FE-04). The (camper) layout's OnboardingGate
 * runs first; signing in is the route proxy's job (IT-01-FE-04 lists /board).
 */
export default function BoardPage() {
  return <BoardScreen />;
}
