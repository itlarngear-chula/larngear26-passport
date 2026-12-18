"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminAuditKeys } from "@/hooks/useAdminAudit";
import { adminDashboardKeys } from "@/hooks/useAdminDashboard";
import { adminHousesKeys } from "@/hooks/useAdminHouses";
import {
  adminDeactivateCamper,
  adminGetCamper,
  adminGetImportBatch,
  adminImportCommit,
  adminImportPreview,
  adminListCampers,
  adminReactivateCamper,
  adminResetOnboarding,
  adminUpdateCamper,
  shouldRetryAdminQuery,
} from "@/lib/api/admin";
import type {
  AdminDeactivateCamperRequest,
  AdminImportPreviewOptions,
  AdminListCampersParams,
  AdminUpdateCamperRequest,
} from "@/types/admin";

export const adminCampersKeys = {
  all: ["admin", "campers"] as const,
  list: (params: AdminListCampersParams = {}) =>
    [...adminCampersKeys.all, "list", params] as const,
  detail: (id: string) => [...adminCampersKeys.all, "detail", id] as const,
  importBatch: (batchId: string) =>
    [...adminCampersKeys.all, "import-batch", batchId] as const,
};

function invalidateCamperRelated(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: adminCampersKeys.all });
  void queryClient.invalidateQueries({ queryKey: adminHousesKeys.all });
  void queryClient.invalidateQueries({ queryKey: adminDashboardKeys.all });
  void queryClient.invalidateQueries({ queryKey: adminAuditKeys.all });
}

export function useAdminCampers(
  params: AdminListCampersParams = {},
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: adminCampersKeys.list(params),
    queryFn: () => adminListCampers(params),
    enabled: options?.enabled ?? true,
    staleTime: 15_000,
    retry: shouldRetryAdminQuery,
  });
}

export function useAdminCamper(
  id: string | null | undefined,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: adminCampersKeys.detail(id ?? ""),
    queryFn: () => adminGetCamper(id ?? ""),
    enabled: Boolean(id) && (options?.enabled ?? true),
    staleTime: 15_000,
    retry: shouldRetryAdminQuery,
  });
}

export function useAdminUpdateCamper() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: AdminUpdateCamperRequest;
    }) => adminUpdateCamper(id, body),
    onSuccess: () => invalidateCamperRelated(queryClient),
  });
}

export function useAdminDeactivateCamper() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: AdminDeactivateCamperRequest;
    }) => adminDeactivateCamper(id, body),
    onSuccess: () => invalidateCamperRelated(queryClient),
  });
}

export function useAdminReactivateCamper() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminReactivateCamper(id),
    onSuccess: () => invalidateCamperRelated(queryClient),
  });
}

export function useAdminResetOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminResetOnboarding(id),
    onSuccess: () => invalidateCamperRelated(queryClient),
  });
}

export function useAdminImportPreview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      csvText,
      options,
    }: {
      csvText: string;
      options: AdminImportPreviewOptions;
    }) => adminImportPreview(csvText, options),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminAuditKeys.all });
    },
  });
}

export function useAdminImportBatch(
  batchId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: adminCampersKeys.importBatch(batchId ?? ""),
    queryFn: () => adminGetImportBatch(batchId ?? ""),
    enabled: Boolean(batchId) && (options?.enabled ?? true),
    staleTime: 10_000,
    retry: shouldRetryAdminQuery,
  });
}

export function useAdminImportCommit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (batchId: string) => adminImportCommit(batchId),
    onSuccess: () => invalidateCamperRelated(queryClient),
  });
}
