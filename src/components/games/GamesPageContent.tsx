"use client";

import { HomeBottomNavigation } from "@/components/home/HomeBottomNavigation";
import { HomeHeader } from "@/components/home/HomeHeader";
import { useGameAvailability } from "@/hooks/useGameAvailability";
import { GameCard } from "./GameCard";
import { GamePageArtwork, GamePageMascot } from "./GamePageArtwork";
import { GAME_LIST } from "./game-list";

export function GamesPageContent() {
  const availability = useGameAvailability();

  return (
    <div className="relative isolate min-h-dvh w-full overflow-hidden">
      <GamePageArtwork />
      <HomeHeader className="mt-0" />

      {/* 480px on wide screens: the width of the art column behind it. */}
      <div className="relative z-10 mx-auto w-full pb-14 md:max-w-[480px]">
        <h1 className="sr-only">เกม</h1>
        <section aria-label="Games" className="mt-[29px] flex flex-col gap-4">
          {GAME_LIST.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              availability={availability[game.id]}
            />
          ))}
        </section>
        <GamePageMascot />
      </div>

      <HomeBottomNavigation />
    </div>
  );
}
