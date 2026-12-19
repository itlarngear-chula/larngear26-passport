"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import type { SortOutcome } from "@/config/waste-sorting";
import { usePlays, useStartAttempt } from "@/hooks/useWasteSorting";
import { gameReducer, INITIAL_GAME_STATE } from "./game-state";

const COUNTDOWN_STEP_MS = 1000;
const TICK_MS = 100;

/**
 * Runs the game: the countdown, the start on the server and the round timer.
 * What may happen when is decided in game-state.ts; this only adds the clock
 * and the API.
 */
export function useWasteSortingGame() {
  const [state, dispatch] = useReducer(gameReducer, INITIAL_GAME_STATE);
  const { phase, count } = state;

  // isLoadingError: a failed refresh keeps the number that is already shown.
  const { data, isPending, isLoadingError, refetch } = usePlays();
  const { mutate: startAttempt, error: startError } = useStartAttempt();
  const startRequestId = useRef<string | null>(null);

  // The API does not send `closed` yet, so a refused start counts as well.
  const isClosed =
    data?.closed === true || startError?.code === "WASTE_SORTING_CLOSED";
  const playsLeft = data?.remainingAttempts ?? 0;
  const canStart = !isClosed && playsLeft > 0;

  useEffect(() => {
    if (phase !== "countdown" || count === 0) return;
    const timer = setTimeout(
      () => dispatch({ type: "count-down" }),
      COUNTDOWN_STEP_MS,
    );
    return () => clearTimeout(timer);
  }, [phase, count]);

  // The server's 30 seconds start with this call, so it comes last.
  useEffect(() => {
    if (phase !== "countdown" || count !== 0) return;
    startRequestId.current ??= crypto.randomUUID();
    startAttempt(startRequestId.current, {
      onSuccess: (attempt) => {
        startRequestId.current = null;
        // The round ended while its answer was lost: there is nothing to play.
        if (attempt.remainingMs === 0) dispatch({ type: "fail-start" });
        else dispatch({ type: "begin-round", attempt, now: performance.now() });
      },
      onError: () => dispatch({ type: "fail-start" }),
    });
  }, [phase, count, startAttempt]);

  useEffect(() => {
    if (phase !== "playing") return;
    const timer = setInterval(
      () => dispatch({ type: "tick", now: performance.now() }),
      TICK_MS,
    );
    return () => clearInterval(timer);
  }, [phase]);

  const score = useCallback(
    (itemId: number, outcome: SortOutcome) =>
      dispatch({ type: "score", itemId, outcome, now: performance.now() }),
    [],
  );

  return {
    state,
    plays: {
      left: playsLeft,
      isClosed,
      isPending,
      isError: isLoadingError,
      refetch,
    },
    canStart,
    start: () => {
      if (canStart) dispatch({ type: "start" });
    },
    openInstructions: () => dispatch({ type: "open-instructions" }),
    closeInstructions: () => dispatch({ type: "close-instructions" }),
    score,
  };
}
