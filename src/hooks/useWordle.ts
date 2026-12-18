"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getWordleStatus,
  submitWordleAnswer,
  submitWordleBonusGuess,
} from "@/lib/api/wordle";
import {
  WordleApiError,
  type SubmitWordleAnswerRequest,
  type SubmitWordleBonusGuessRequest,
  type WordleStatusResponse,
} from "@/types/wordle";

export const wordleQueryKeys = {
  all: ["wordle"] as const,
  status: () => [...wordleQueryKeys.all, "status"] as const,
  adminWords: () => [...wordleQueryKeys.all, "admin", "words"] as const,
  adminSummary: () => [...wordleQueryKeys.all, "admin", "summary"] as const,
};

export function shouldRetryWordleQuery(
  failureCount: number,
  error: unknown,
): boolean {
  if (failureCount >= 1) return false;
  if (error instanceof WordleApiError) {
    if (error.status !== null && error.status >= 400 && error.status < 500) {
      return false;
    }
  }
  return true;
}

export interface UseWordleStatusResult {
  data: WordleStatusResponse | undefined;
  isLoading: boolean;
  error: WordleApiError | Error | null;
  refetch: () => Promise<unknown>;
}

export function useWordleStatus(): UseWordleStatusResult {
  const query = useQuery<WordleStatusResponse, WordleApiError | Error>({
    queryKey: wordleQueryKeys.status(),
    queryFn: getWordleStatus,
    retry: shouldRetryWordleQuery,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useSubmitWordleAnswer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitWordleAnswerRequest) => submitWordleAnswer(input),
    onSuccess: (result) => {
      queryClient.setQueryData<WordleStatusResponse>(
        wordleQueryKeys.status(),
        (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            days: prev.days.map((day) =>
              day.day === result.day
                ? {
                    ...day,
                    state: "answered",
                    submission: {
                      guess: result.guess,
                      feedback: result.feedback,
                      isCorrect: result.isCorrect,
                      submittedAt: result.submittedAt,
                    },
                  }
                : day,
            ),
            bonus:
              result.bonusUnlocked && prev.bonus.state === "locked"
                ? { ...prev.bonus, state: "unlocked" }
                : prev.bonus,
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: wordleQueryKeys.status(),
      });
    },
  });
}

export function useSubmitWordleBonusGuess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitWordleBonusGuessRequest) =>
      submitWordleBonusGuess(input),
    onSuccess: (result) => {
      queryClient.setQueryData<WordleStatusResponse>(
        wordleQueryKeys.status(),
        (prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            bonus: {
              ...prev.bonus,
              state: result.solved ? "solved" : prev.bonus.state,
              solvedAt:
                result.solved && !prev.bonus.solvedAt
                  ? result.submittedAt
                  : prev.bonus.solvedAt,
              guesses: [
                ...prev.bonus.guesses,
                {
                  guess: result.guess,
                  feedback: result.feedback,
                  isCorrect: result.isCorrect,
                  submittedAt: result.submittedAt,
                },
              ],
            },
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: wordleQueryKeys.status(),
      });
    },
  });
}
