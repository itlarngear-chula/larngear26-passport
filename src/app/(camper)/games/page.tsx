import type { Metadata } from "next";
import { GamesPageContent } from "@/components/games/GamesPageContent";

export const metadata: Metadata = {
  title: "Game | LG26 Passport",
};

export default function GamesPage() {
  return (
    <main className="bg-background-900 flex flex-1 justify-center">
      <GamesPageContent />
    </main>
  );
}
