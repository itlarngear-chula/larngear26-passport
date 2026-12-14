"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminGenerateWrap,
  adminGetHouseWrap,
  adminListWrap,
  adminPublish,
  adminSaveManualInputs,
  adminUnpublish,
  adminUpdateSettings,
  adminUpdateSnapshot,
} from "@/lib/api/wrap";
import type {
  AdminGenerateWrapRequest,
  AdminHouseWrapDetail,
  AdminListWrapResponse,
  AdminManualWrapInputs,
  AdminUpdateSnapshotRequest,
  AdminWrapSettings,
  WrapApiError,
} from "@/types/wrap";
import { shouldRetryWrapQuery, wrapQueryKeys } from "./useWrap";

export interface UseAdminWrapListResult {
  data: AdminListWrapResponse | undefined;
  isLoading: boolean;
  error: WrapApiError | Error | null;
  refetch: () => Promise<unknown>;
}

export function useAdminWrapList(): UseAdminWrapListResult {
  const query = useQuery({
    queryKey: wrapQueryKeys.adminList(),
    queryFn: adminListWrap,
    retry: shouldRetryWrapQuery,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export interface UseAdminHouseWrapResult {
  data: AdminHouseWrapDetail | undefined;
  isLoading: boolean;
  error: WrapApiError | Error | null;
  refetch: () => Promise<unknown>;
}

export function useAdminHouseWrap(houseId: string): UseAdminHouseWrapResult {
  const query = useQuery({
    queryKey: wrapQueryKeys.adminHouse(houseId),
    queryFn: () => adminGetHouseWrap(houseId),
    enabled: Boolean(houseId),
    retry: shouldRetryWrapQuery,
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useAdminGenerateWrap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input?: AdminGenerateWrapRequest) => adminGenerateWrap(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: wrapQueryKeys.all });
    },
  });
}

export function useAdminUpdateSnapshot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      snapshotId,
      patch,
    }: {
      snapshotId: string;
      patch: AdminUpdateSnapshotRequest;
    }) => adminUpdateSnapshot(snapshotId, patch),
    onSuccess: (snapshot) => {
      void queryClient.invalidateQueries({
        queryKey: wrapQueryKeys.adminHouse(snapshot.houseId),
      });
      void queryClient.invalidateQueries({
        queryKey: wrapQueryKeys.adminList(),
      });
    },
  });
}

export function useAdminSaveManualInputs() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      houseId,
      inputs,
    }: {
      houseId: string;
      inputs: AdminManualWrapInputs;
    }) => adminSaveManualInputs(houseId, inputs),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: wrapQueryKeys.adminHouse(variables.houseId),
      });
      void queryClient.invalidateQueries({
        queryKey: wrapQueryKeys.adminList(),
      });
    },
  });
}

export function useAdminPublishWrap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (snapshotId: string) => adminPublish(snapshotId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: wrapQueryKeys.all });
    },
  });
}

export function useAdminUnpublishWrap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (snapshotId: string) => adminUnpublish(snapshotId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: wrapQueryKeys.all });
    },
  });
}

export function useAdminUpdateWrapSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: AdminWrapSettings) => adminUpdateSettings(settings),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: wrapQueryKeys.all });
    },
  });
}
