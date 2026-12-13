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
  INVALID_CREDENTIALS: "Incorrect ID or password.",
  ACCOUNT_NOT_FOUND: "We couldn't find this account.",
  RATE_LIMITED: "Too many attempts. Please wait a moment and try again.",
  PAYLOAD_TOO_LARGE: "Please check the information you entered.",
  UNAUTHORIZED: "Please sign in to continue.",
  FORBIDDEN: "You don't have access to this page.",
  SESSION_EXPIRED: "Your session has expired. Please sign in again.",
  VALIDATION_ERROR: "Please check the information you entered.",
  NOT_FOUND: "The requested item could not be found.",
  CATEGORY_NOT_EMPTY: "This category still has active FAQs.",
  INTERNAL_ERROR: "Something went wrong on our side. Please try again.",
  VALIDATION_ERROR: "Please check the information you entered.",
  ATTEMPT_LIMIT_REACHED: "You've used all three attempts.",
  ATTEMPT_NOT_FOUND: "We couldn't find this game attempt.",
  ATTEMPT_IN_PROGRESS: "Wait until the game ends before submitting your score.",
  RESULT_CONFLICT: "A different score has already been saved for this attempt.",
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
