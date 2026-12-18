import {
  AuthError,
  getAuthErrorMessage,
  isApiErrorCode,
} from "@/lib/auth/errors";
import type { ApiErrorCode, ClientErrorCode } from "@/lib/auth/types";

/**
 * Error codes the app's API endpoints (camper, house, messages) can return:
 * the shared auth codes plus VALIDATION_ERROR (docs/api/camper.md "Shared
 * Error Codes"). /api/messages uses RATE_LIMITED from the auth codes too,
 * and /api/admin/messages/:id answers NOT_FOUND for an unknown id.
 */
export type ApiClientErrorCode =
  ApiErrorCode | "VALIDATION_ERROR" | "NOT_FOUND" | ClientErrorCode;

/** field -> message, from a VALIDATION_ERROR body. `_body` is form-level. */
export type ValidationDetails = Record<string, string>;

/** Error thrown by the API clients (camper, house, messages) on any failure. */
export class ApiError extends Error {
  readonly code: ApiClientErrorCode;
  readonly status: number | null;
  /** Only set for VALIDATION_ERROR. */
  readonly details: ValidationDetails | null;

  constructor(
    code: ApiClientErrorCode,
    status: number | null,
    options?: { message?: string; details?: ValidationDetails | null },
  ) {
    super(options?.message ?? code);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = options?.details ?? null;
  }
}

function toCode(value: unknown): ApiClientErrorCode {
  if (
    value === "VALIDATION_ERROR" ||
    value === "NOT_FOUND" ||
    isApiErrorCode(value)
  )
    return value;
  return "UNKNOWN_ERROR";
}

function toDetails(value: unknown): ValidationDetails | null {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return null;
  const entries = Object.entries(value).filter(
    (e): e is [string, string] => typeof e[1] === "string",
  );
  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

/**
 * fetch wrapper: JSON in/out, session cookie, errors become ApiError.
 * A 204 (e.g. DELETE /api/admin/messages/:id) resolves with undefined.
 */
export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      // Only with a JSON body: on a cross-origin API it would force a
      // preflight. FormData sets its own multipart Content-Type.
      headers: {
        ...(typeof init?.body === "string" && {
          "Content-Type": "application/json",
        }),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError("NETWORK_ERROR", null);
  }

  if (res.ok) {
    if (res.status === 204) return undefined as T;
    // A 2xx that isn't JSON is still an ApiError, so callers handle one type.
    try {
      return (await res.json()) as T;
    } catch {
      throw new ApiError("UNKNOWN_ERROR", res.status);
    }
  }

  const body: unknown = await res.json().catch(() => null);
  const err = (
    body as { error?: { code?: unknown; message?: unknown; details?: unknown } }
  )?.error;
  throw new ApiError(toCode(err?.code), res.status, {
    message: typeof err?.message === "string" ? err.message : undefined,
    details: toDetails(err?.details),
  });
}

/** 4xx won't fix itself on retry; 5xx and network errors might. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status !== null && error.status < 500)
    return false;
  return failureCount < 2;
}

/** UI message for any thrown value (ApiError, AuthError or otherwise). */
export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "VALIDATION_ERROR")
      return "Please check the information you entered.";
    if (error.code === "NOT_FOUND") return "This item no longer exists.";
    return getAuthErrorMessage(error.code);
  }
  if (error instanceof AuthError) return getAuthErrorMessage(error.code);
  return getAuthErrorMessage("UNKNOWN_ERROR");
}
