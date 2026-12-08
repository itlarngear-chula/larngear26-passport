"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useMemo, type ReactNode } from "react";
import { authApi } from "@/lib/auth/client";
import { AuthError } from "@/lib/auth/errors";
import type { AuthUser, LoginRequest, Role } from "@/lib/auth/types";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export type AuthContextValue = {
  user: AuthUser | null;
  role: Role | null;
  status: AuthStatus;
  /** Last /me failure other than "signed out" (e.g. network); else null. */
  error: AuthError | null;
  /** Resolves with the user; rejects with AuthError (see getErrorMessage). */
  login: (credentials: LoginRequest) => Promise<AuthUser>;
  logout: () => Promise<void>;
  /** Re-reads the session from /api/auth/me. */
  refresh: () => Promise<void>;
  isLoggingIn: boolean;
  isLoggingOut: boolean;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export const authQueryKey = ["auth", "me"] as const;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: authQueryKey,
    queryFn: authApi.me,
    staleTime: 5 * 60 * 1000,
    // Don't retry client errors; a transient network/5xx gets one retry.
    retry: (count, error) =>
      count < 1 &&
      !(
        error instanceof AuthError &&
        error.status !== null &&
        error.status < 500
      ),
  });

  const loginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (user) => queryClient.setQueryData(authQueryKey, user),
  });

  const logoutMutation = useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      // Drop every cached query so the next user never sees stale data.
      queryClient.removeQueries({
        predicate: (q) => q.queryKey[0] !== authQueryKey[0],
      });
      queryClient.setQueryData(authQueryKey, null);
    },
  });

  const { mutateAsync: loginAsync } = loginMutation;
  const { mutateAsync: logoutAsync } = logoutMutation;
  const { refetch } = meQuery;

  const login = useCallback(
    (credentials: LoginRequest) => loginAsync(credentials),
    [loginAsync],
  );
  const logout = useCallback(() => logoutAsync(), [logoutAsync]);
  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const user = meQuery.data ?? null;
  const status: AuthStatus = meQuery.isPending
    ? "loading"
    : user
      ? "authenticated"
      : "unauthenticated";
  const meError = meQuery.error;
  const error = useMemo(
    () =>
      meError instanceof AuthError
        ? meError
        : meError
          ? new AuthError("UNKNOWN_ERROR", null)
          : null,
    [meError],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role: user?.role ?? null,
      status,
      error,
      login,
      logout,
      refresh,
      isLoggingIn: loginMutation.isPending,
      isLoggingOut: logoutMutation.isPending,
    }),
    [
      user,
      status,
      error,
      login,
      logout,
      refresh,
      loginMutation.isPending,
      logoutMutation.isPending,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
