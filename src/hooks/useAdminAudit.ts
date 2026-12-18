"use client";

import { useQuery } from "@tanstack/react-query";
import { adminListAudit, shouldRetryAdminQuery } from "@/lib/api/admin";
import type { AdminListAuditParams } from "@/types/admin";

export const adminAuditKeys = {
  all: ["admin", "audit"] as const,
  list: (params: AdminListAuditParams = {}) =>
    [...adminAuditKeys.all, "list", params] as const,
};

export function useAdminAudit(
  params: AdminListAuditParams = {},
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: adminAuditKeys.list(params),
    queryFn: () => adminListAudit(params),
    enabled: options?.enabled ?? true,
    staleTime: 15_000,
    retry: shouldRetryAdminQuery,
  });
}
