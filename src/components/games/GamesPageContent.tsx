"use client";

import { HomeBottomNavigation } from "@/components/home/HomeBottomNavigation";
import { HomeHeader } from "@/components/home/HomeHeader";
import { useGameAvailability } from "@/hooks/useGameAvailability";
import { GameCard } from "./GameCard";
import { GamePageArtwork, GamePageSpeechBubble } from "./GamePageArtwork";
import { GAME_LIST } from "./game-list";

export function GamesPageContent() {
  const availability = useGameAvailability();

  return (
    <div className="bg-background-900 relative isolate mx-auto min-h-[874px] w-full max-w-[402px] overflow-hidden">
      <GamePageArtwork />

      <div className="relative z-10 min-h-[874px] pb-32">
        <h1 className="sr-only">เกม</h1>
        <div className="relative z-30">
          <HomeHeader />
        </div>

        <section
          aria-label="Games"
          className="relative z-10 mt-[78px] flex flex-col gap-4"
        >
          {GAME_LIST.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              availability={availability[game.id]}
            />
          ))}
        </section>
      </div>

      <GamePageSpeechBubble />
      <HomeBottomNavigation />
    </div>
  );
}
