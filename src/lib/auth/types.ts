/**
 * Wire types for /api/auth/*. Mirrors docs/api/auth.md (BE-02).
 * If the contract changes, update this file; the rest of the client derives
 * from it.
 */

export type Role = "camper" | "admin";
export type AdminRole = "staff" | "super_admin";

export type CamperUser = {
  role: "camper";
  /** campers.id */
  id: string;
  lgId: string;
  firstName: string | null;
  lastName: string | null;
  nickname: string | null;
  houseId: string | null;
};

export type AdminUser = {
  role: "admin";
  /** admins.id */
  id: string;
  adminRole: AdminRole;
};

export type AuthUser = CamperUser | AdminUser;

/**
 * POST /api/auth/camper/login. Camper only; admin login is a separate
 * endpoint (BE-03 / FE-03).
 */
export type LoginRequest = {
  /** LG ID, case-sensitive. */
  identifier: string;
  /** Date of birth, DDMMYYYY with a Buddhist Era year, e.g. 01022550. */
  password: string;
};

/** POST /api/auth/admin/login; account password, not a Buddhist Era date. */
export type AdminLoginRequest = {
  /** Student ID, preserving leading zeros. */
  identifier: string;
  password: string;
};

/** 200 from either login endpoint and GET /api/auth/me */
export type SessionResponse = { user: AuthUser };

/** "Shared errors" in docs/api/auth.md. Every non-2xx body is `ApiErrorBody`. */
export const API_ERROR_CODES = [
  "INVALID_CREDENTIALS",
  "ACCOUNT_NOT_FOUND",
  "RATE_LIMITED",
  "PAYLOAD_TOO_LARGE",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "SESSION_EXPIRED",
  "NOT_FOUND",
  "CATEGORY_NOT_EMPTY",
  "INTERNAL_ERROR",
  "VALIDATION_ERROR",
  "ATTEMPT_LIMIT_REACHED",
  "WASTE_SORTING_CLOSED",
  "ATTEMPT_NOT_FOUND",
  "ATTEMPT_IN_PROGRESS",
  "RESULT_CONFLICT",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export type ApiErrorBody = {
  error: {
    code: ApiErrorCode;
    message?: string;
    details?: Record<string, string>;
  };
};

/** Codes the client produces itself when there is no usable server reply. */
export type ClientErrorCode = "NETWORK_ERROR" | "UNKNOWN_ERROR";

export type AuthErrorCode = ApiErrorCode | ClientErrorCode;
