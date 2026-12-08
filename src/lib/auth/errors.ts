import {
  API_ERROR_CODES,
  type ApiErrorCode,
  type AuthErrorCode,
} from "./types";

/** Error thrown by the auth client for any failed request. */
export class AuthError extends Error {
  readonly code: AuthErrorCode;
  readonly status: number | null;

  constructor(code: AuthErrorCode, status: number | null, message?: string) {
    super(message ?? code);
    this.name = "AuthError";
    this.code = code;
    this.status = status;
  }
}

export function isApiErrorCode(value: unknown): value is ApiErrorCode {
  return (
    typeof value === "string" &&
    (API_ERROR_CODES as ReadonlyArray<string>).includes(value)
  );
}

/** The one place error codes become UI text. */
const MESSAGES: Record<AuthErrorCode, string> = {
  UNAUTHENTICATED: "Please sign in to continue.",
  INVALID_CREDENTIALS: "Incorrect ID or password.",
  ACCOUNT_NOT_LINKED:
    "This account isn't linked to a camper or admin yet. Please contact staff.",
  FORBIDDEN: "You don't have access to this page.",
  VALIDATION_ERROR: "Please check the information you entered.",
  RATE_LIMITED: "Too many attempts. Please wait a moment and try again.",
  INTERNAL_ERROR: "Something went wrong on our side. Please try again.",
  NETWORK_ERROR: "Can't reach the server. Check your connection.",
  UNKNOWN_ERROR: "Something went wrong. Please try again.",
};

export function getAuthErrorMessage(code: AuthErrorCode): string {
  return MESSAGES[code];
}

/** UI message for any thrown value (AuthError or otherwise). */
export function getErrorMessage(error: unknown): string {
  if (error instanceof AuthError) return MESSAGES[error.code];
  return MESSAGES.UNKNOWN_ERROR;
}
