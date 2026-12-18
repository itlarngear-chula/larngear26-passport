"use client";

import { useQuery } from "@tanstack/react-query";
import { adminGetSummary, shouldRetryAdminQuery } from "@/lib/api/admin";

export const adminDashboardKeys = {
  all: ["admin", "dashboard"] as const,
  summary: () => [...adminDashboardKeys.all, "summary"] as const,
};

export function useAdminDashboard(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminDashboardKeys.summary(),
    queryFn: adminGetSummary,
    enabled: options?.enabled ?? true,
    // Matches the server-side 30s dashboard summary cache TTL
    staleTime: 30_000,
    retry: shouldRetryAdminQuery,
  });
}
