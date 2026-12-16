"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminCreateCategory,
  adminCreateFaq,
  adminDeleteCategory,
  adminDeleteFaq,
  adminListCategories,
  adminListFaqs,
  adminReorder,
  adminRestoreFaq,
  adminUpdateCategory,
  adminUpdateFaq,
} from "@/lib/api/faq";
import type {
  AdminCreateCategoryRequest,
  AdminCreateFaqRequest,
  AdminFaqListQuery,
  AdminReorderRequest,
  AdminRestoreFaqRequest,
  AdminUpdateCategoryRequest,
  AdminUpdateFaqRequest,
} from "@/types/faq";
import { FAQ_QUERY_KEYS, shouldRetryFaqQuery } from "./useFaq";

function useInvalidateFaqCaches() {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: FAQ_QUERY_KEYS.camperAll }),
      queryClient.invalidateQueries({ queryKey: FAQ_QUERY_KEYS.adminAll }),
    ]);
  };
}

export function useAdminFaqs(query: AdminFaqListQuery = {}) {
  const result = useQuery({
    queryKey: FAQ_QUERY_KEYS.adminList(query),
    queryFn: () => adminListFaqs(query),
    retry: shouldRetryFaqQuery,
  });

  return {
    data: result.data,
    isLoading: result.isLoading,
    error: result.error,
    isFetching: result.isFetching,
    refetch: result.refetch,
  };
}

export function useAdminFaqCategories(includeDeleted = false) {
  const result = useQuery({
    queryKey: FAQ_QUERY_KEYS.adminCategories(includeDeleted),
    queryFn: () => adminListCategories(includeDeleted),
    retry: shouldRetryFaqQuery,
  });

  return {
    data: result.data,
    isLoading: result.isLoading,
    error: result.error,
    isFetching: result.isFetching,
    refetch: result.refetch,
  };
}

export function useAdminCreateFaq() {
  const invalidate = useInvalidateFaqCaches();
  return useMutation({
    mutationFn: (payload: AdminCreateFaqRequest) => adminCreateFaq(payload),
    onSuccess: invalidate,
  });
}

export function useAdminUpdateFaq() {
  const invalidate = useInvalidateFaqCaches();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: AdminUpdateFaqRequest;
    }) => adminUpdateFaq(id, payload),
    onSuccess: invalidate,
  });
}

export function useAdminDeleteFaq() {
  const invalidate = useInvalidateFaqCaches();
  return useMutation({
    mutationFn: (id: string) => adminDeleteFaq(id),
    onSuccess: invalidate,
  });
}

export function useAdminRestoreFaq() {
  const invalidate = useInvalidateFaqCaches();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload?: AdminRestoreFaqRequest;
    }) => adminRestoreFaq(id, payload),
    onSuccess: invalidate,
  });
}

export function useAdminCreateFaqCategory() {
  const invalidate = useInvalidateFaqCaches();
  return useMutation({
    mutationFn: (payload: AdminCreateCategoryRequest) =>
      adminCreateCategory(payload),
    onSuccess: invalidate,
  });
}

export function useAdminUpdateFaqCategory() {
  const invalidate = useInvalidateFaqCaches();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: AdminUpdateCategoryRequest;
    }) => adminUpdateCategory(id, payload),
    onSuccess: invalidate,
  });
}

export function useAdminDeleteFaqCategory() {
  const invalidate = useInvalidateFaqCaches();
  return useMutation({
    mutationFn: (id: string) => adminDeleteCategory(id),
    onSuccess: invalidate,
  });
}

export function useAdminReorderFaq() {
  const invalidate = useInvalidateFaqCaches();
  return useMutation({
    mutationFn: (payload: AdminReorderRequest) => adminReorder(payload),
    onSuccess: invalidate,
  });
}
