"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";
import type { SortOutcome } from "@/config/waste-sorting";
import { useAuth } from "@/hooks/useAuth";
import {
  usePlays,
  useStartAttempt,
  useSubmitResult,
} from "@/hooks/useWasteSorting";
import { gameReducer, getCompletedRound, getInitialState } from "./game-state";
import {
  getFailedSaveStatus,
  readUnsavedResult,
  type SaveStatus,
} from "./result-save";

const COUNTDOWN_STEP_MS = 1000;
const TICK_MS = 100;

/**
 * Runs the game: the countdown, the start on the server, the round timer and
 * saving the score.
 * What may happen when is decided in game-state.ts; this only adds the clock
 * and the API.
 */
export function useWasteSortingGame() {
  const { user } = useAuth();
  // OnboardingGate shows this page only in the browser, with a known camper.
  const [state, dispatch] = useReducer(gameReducer, user, (camper) =>
    getInitialState(camper && readUnsavedResult(camper.id)),
  );
  const { phase, count } = state;

  // isLoadingError: a failed refresh keeps the number that is already shown.
  const { data, isPending, isLoadingError, refetch } = usePlays();
  const { mutate: startAttempt, error: startError } = useStartAttempt();
  const startRequestId = useRef<string | null>(null);

  const { mutate: submitResult, ...submission } = useSubmitResult();
  const round = getCompletedRound(state);
  const attemptId = round?.attemptId;
  const finalScore = round?.finalScore;
  // What is sent for this round, also when it is sent again.
  const result = useMemo(
    () =>
      attemptId === undefined || finalScore === undefined
        ? null
        : { attemptId, finalScore },
    [attemptId, finalScore],
  );

  // The submission may still be the one of the round before.
  const isOfThisRound = submission.variables === result;
  let saveStatus: SaveStatus = "saving";
  if (isOfThisRound && submission.isSuccess) saveStatus = "saved";
  if (isOfThisRound && submission.error)
    saveStatus = getFailedSaveStatus(submission.error);
  // The next play would throw away a score that is not saved yet.
  const hasUnsavedScore =
    result !== null && (saveStatus === "saving" || saveStatus === "failed");

  // The API does not send `closed` yet, so a refused start counts as well.
  const isClosed =
    data?.closed === true || startError?.code === "WASTE_SORTING_CLOSED";
  const playsLeft = data?.remainingAttempts ?? 0;
  const canStart = !isClosed && playsLeft > 0 && !hasUnsavedScore;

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

  useEffect(() => {
    if (result) submitResult(result);
  }, [result, submitResult]);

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
    save: {
      status: saveStatus,
      hasConflict:
        isOfThisRound && submission.error?.code === "RESULT_CONFLICT",
      retry: () => {
        if (result) submitResult(result);
      },
    },
  };
}
