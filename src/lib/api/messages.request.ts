import { getAuthErrorMessage, isApiErrorCode } from "@/lib/auth/errors";
import type { ApiErrorCode, ClientErrorCode } from "@/lib/auth/types";

/*
 * TODO: temporary copy. PR #19 (IT-127) adds a shared lib/api/request.ts with
 * the same names. When it is merged, delete this file and import from there.
 * The shared file also handles 204 (no body); this copy does not, because
 * /api/messages always returns JSON.
 */

export type ApiClientErrorCode =
  ApiErrorCode | "VALIDATION_ERROR" | ClientErrorCode;

/** field -> message, from a VALIDATION_ERROR body. */
export type ValidationDetails = Record<string, string>;

/** Error thrown by the messages client for any failed request. */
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
  if (value === "VALIDATION_ERROR" || isApiErrorCode(value)) return value;
  return "UNKNOWN_ERROR";
}

function toDetails(value: unknown): ValidationDetails | null {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return null;
  const entries = Object.entries(value).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  );
  return entries.length > 0 ? Object.fromEntries(entries) : null;
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

/** fetch wrapper: JSON in and out, session cookie, errors become ApiError. */
export async function apiRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      // Only with a body: on a cross-origin API it would force a preflight.
      headers: {
        ...(init?.body !== undefined && {
          "Content-Type": "application/json",
        }),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiError("NETWORK_ERROR", null);
  }

  if (res.ok) return (await res.json()) as T;

  const body: unknown = await res.json().catch(() => null);
  const err = (
    body as { error?: { code?: unknown; message?: unknown; details?: unknown } }
  )?.error;
  throw new ApiError(toCode(err?.code), res.status, {
    message: typeof err?.message === "string" ? err.message : undefined,
    details: toDetails(err?.details),
  });
}

/** A 4xx won't fix itself on retry; 5xx and network errors might. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status !== null && error.status < 500)
    return false;
  return failureCount < 2;
}

/** General UI message for any thrown value. */
export function getApiErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return getAuthErrorMessage("UNKNOWN_ERROR");
  if (error.code === "VALIDATION_ERROR")
    return "Please check the information you entered.";
  return getAuthErrorMessage(error.code);
}
