import type { Metadata } from "next";
import { LeaderboardPageContent } from "@/components/leaderboard/LeaderboardPageContent";

export const metadata: Metadata = {
  title: "Leaderboard | LG26 Passport",
};

/**
 * Camper Gear Leaderboard (IT-238). The (camper) layout's OnboardingGate runs
 * first; signing in is the route proxy's job (`/leaderboard` in routes.ts).
 */
export default function LeaderboardPage() {
  return (
    <main className="from-background-500 to-background-400 flex min-h-dvh flex-1 bg-gradient-to-b">
      <LeaderboardPageContent />
    </main>
  );
}
