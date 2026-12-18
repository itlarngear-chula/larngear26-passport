"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminAuditKeys } from "@/hooks/useAdminAudit";
import {
  adminCreateAdmin,
  adminListAdmins,
  adminUpdateAdminRole,
  shouldRetryAdminQuery,
} from "@/lib/api/admin";
import type {
  AdminCreateAdminRequest,
  AdminUpdateAdminRoleRequest,
} from "@/types/admin";

export const adminUsersKeys = {
  all: ["admin", "users"] as const,
  list: () => [...adminUsersKeys.all, "list"] as const,
};

export function useAdminUsers(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: adminUsersKeys.list(),
    queryFn: adminListAdmins,
    enabled: options?.enabled ?? true,
    staleTime: 15_000,
    retry: shouldRetryAdminQuery,
  });
}

export function useAdminCreateAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AdminCreateAdminRequest) => adminCreateAdmin(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminUsersKeys.all });
      void queryClient.invalidateQueries({ queryKey: adminAuditKeys.all });
    },
  });
}

export function useAdminUpdateAdminRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: AdminUpdateAdminRoleRequest;
    }) => adminUpdateAdminRole(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminUsersKeys.all });
      void queryClient.invalidateQueries({ queryKey: adminAuditKeys.all });
    },
  });
}
