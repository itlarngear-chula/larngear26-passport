"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminGetWordleSummary,
  adminListWordleWords,
  adminUpdateWordleWord,
} from "@/lib/api/wordle";
import type {
  AdminUpdateWordleWordRequest,
  AdminWordleSummaryResponse,
  AdminWordleWordListResponse,
  WordleApiError,
} from "@/types/wordle";
import { shouldRetryWordleQuery, wordleQueryKeys } from "./useWordle";

export interface UseAdminWordleWordsResult {
  data: AdminWordleWordListResponse | undefined;
  isLoading: boolean;
  error: WordleApiError | Error | null;
  refetch: () => Promise<unknown>;
}

export function useAdminWordleWords(): UseAdminWordleWordsResult {
  const query = useQuery<AdminWordleWordListResponse, WordleApiError | Error>({
    queryKey: wordleQueryKeys.adminWords(),
    queryFn: adminListWordleWords,
    retry: shouldRetryWordleQuery,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export interface UseAdminWordleSummaryResult {
  data: AdminWordleSummaryResponse | undefined;
  isLoading: boolean;
  error: WordleApiError | Error | null;
  refetch: () => Promise<unknown>;
}

export function useAdminWordleSummary(): UseAdminWordleSummaryResult {
  const query = useQuery<AdminWordleSummaryResponse, WordleApiError | Error>({
    queryKey: wordleQueryKeys.adminSummary(),
    queryFn: adminGetWordleSummary,
    retry: shouldRetryWordleQuery,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useAdminUpdateWordleWord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      wordId,
      patch,
    }: {
      wordId: string;
      patch: AdminUpdateWordleWordRequest;
    }) => adminUpdateWordleWord(wordId, patch),
    onSuccess: ({ word }) => {
      queryClient.setQueryData<AdminWordleWordListResponse>(
        wordleQueryKeys.adminWords(),
        (prev) => {
          if (!prev) return prev;
          return {
            words: prev.words.map((item) =>
              item.id === word.id ? word : item,
            ),
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: wordleQueryKeys.adminWords(),
      });
      void queryClient.invalidateQueries({
        queryKey: wordleQueryKeys.adminSummary(),
      });
    },
  });
}
