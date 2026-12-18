"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminGetBadgeSummary,
  adminListBooths,
  adminRegenerateQr,
  adminUpdateBooth,
} from "@/lib/api/badges";
import type {
  AdminBadgeBoothListResponse,
  AdminBadgeSummaryResponse,
  AdminUpdateBoothRequest,
  BadgeApiError,
} from "@/types/badges";
import { badgeQueryKeys, shouldRetryBadgeQuery } from "./useBadges";

export interface UseAdminBadgeBoothsResult {
  data: AdminBadgeBoothListResponse | undefined;
  isLoading: boolean;
  error: BadgeApiError | Error | null;
  refetch: () => Promise<unknown>;
}

export function useAdminBadgeBooths(): UseAdminBadgeBoothsResult {
  const query = useQuery<AdminBadgeBoothListResponse, BadgeApiError | Error>({
    queryKey: badgeQueryKeys.adminBooths(),
    queryFn: adminListBooths,
    retry: shouldRetryBadgeQuery,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export interface UseAdminBadgeSummaryResult {
  data: AdminBadgeSummaryResponse | undefined;
  isLoading: boolean;
  error: BadgeApiError | Error | null;
  refetch: () => Promise<unknown>;
}

export function useAdminBadgeSummary(): UseAdminBadgeSummaryResult {
  const query = useQuery<AdminBadgeSummaryResponse, BadgeApiError | Error>({
    queryKey: badgeQueryKeys.adminSummary(),
    queryFn: adminGetBadgeSummary,
    retry: shouldRetryBadgeQuery,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useAdminUpdateBooth() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      boothId,
      patch,
    }: {
      boothId: string;
      patch: AdminUpdateBoothRequest;
    }) => adminUpdateBooth(boothId, patch),
    onSuccess: ({ booth }) => {
      queryClient.setQueryData<AdminBadgeBoothListResponse>(
        badgeQueryKeys.adminBooths(),
        (prev) => {
          if (!prev) return prev;
          return {
            booths: prev.booths.map((item) =>
              item.id === booth.id ? booth : item,
            ),
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: badgeQueryKeys.adminBooths(),
      });
      void queryClient.invalidateQueries({
        queryKey: badgeQueryKeys.adminSummary(),
      });
    },
  });
}

export function useAdminRegenerateQr() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (boothId: string) => adminRegenerateQr(boothId),
    onSuccess: (regenerated) => {
      queryClient.setQueryData<AdminBadgeBoothListResponse>(
        badgeQueryKeys.adminBooths(),
        (prev) => {
          if (!prev) return prev;
          return {
            booths: prev.booths.map((item) =>
              item.id === regenerated.boothId
                ? {
                    ...item,
                    qrToken: regenerated.qrPayload,
                    manualCode: regenerated.manualCode,
                    updatedAt: regenerated.updatedAt,
                    updatedBy: regenerated.updatedBy,
                  }
                : item,
            ),
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: badgeQueryKeys.adminBooths(),
      });
    },
  });
}
