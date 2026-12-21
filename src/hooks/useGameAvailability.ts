"use client";

import { useQueries } from "@tanstack/react-query";
import {
  getWasteSortingAvailability,
  getWordleAvailability,
} from "@/lib/api/games";
import type { GameAvailability } from "@/mocks/games/game-status";

const gameStatusQueryKeys = {
  wasteSorting: ["games", "waste-sorting", "availability"] as const,
  wordle: ["games", "wordle", "availability"] as const,
};

const pollingOptions = {
  retry: false,
  staleTime: 30_000,
  refetchInterval: 60_000,
  refetchOnWindowFocus: true,
} as const;

/** Game API failures are left to the game page; the listing remains usable. */
export function useGameAvailability(): {
  wasteSorting: GameAvailability;
  wordle: GameAvailability;
} {
  const [wasteSorting, wordle] = useQueries({
    queries: [
      {
        ...pollingOptions,
        queryKey: gameStatusQueryKeys.wasteSorting,
        queryFn: getWasteSortingAvailability,
      },
      {
        ...pollingOptions,
        queryKey: gameStatusQueryKeys.wordle,
        queryFn: getWordleAvailability,
      },
    ],
  });

  return {
    // A status failure must not disable a game; its own page can show an error.
    wasteSorting: wasteSorting.data ?? "open",
    wordle: wordle.data ?? "open",
  };
}
