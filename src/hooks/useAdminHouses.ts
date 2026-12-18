"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminAuditKeys } from "@/hooks/useAdminAudit";
import { adminDashboardKeys } from "@/hooks/useAdminDashboard";
import {
  adminGetHouse,
  adminListHouses,
  adminUpdateHouse,
  shouldRetryAdminQuery,
} from "@/lib/api/admin";
import type {
  AdminGetHouseParams,
  AdminUpdateHouseRequest,
} from "@/types/admin";

export const adminHousesKeys = {
  all: ["admin", "houses"] as const,
  list: () => [...adminHousesKeys.all, "list"] as const,
  detail: (id: string, params: AdminGetHouseParams = {}) =>
    [...adminHousesKeys.all, "detail", id, params] as const,
};

export function useAdminHouses(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminHousesKeys.list(),
    queryFn: adminListHouses,
    enabled: options?.enabled ?? true,
    staleTime: 30_000,
    retry: shouldRetryAdminQuery,
  });
}

export function useAdminHouse(
  id: string | null | undefined,
  params: AdminGetHouseParams = {},
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: adminHousesKeys.detail(id ?? "", params),
    queryFn: () => adminGetHouse(id ?? "", params),
    enabled: Boolean(id) && (options?.enabled ?? true),
    staleTime: 15_000,
    retry: shouldRetryAdminQuery,
  });
}

export function useAdminUpdateHouse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: AdminUpdateHouseRequest;
    }) => adminUpdateHouse(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminHousesKeys.all });
      void queryClient.invalidateQueries({ queryKey: adminDashboardKeys.all });
      void queryClient.invalidateQueries({ queryKey: adminAuditKeys.all });
    },
  });
}
