/**
 * Wire types for /api/auth/*.
 *
 * Must match docs/api/auth.md (BE-02). That doc does not exist yet, so these
 * are provisional and based on the identity schema (docs/db/identity.md).
 * When BE-02 lands, update this file only; everything else derives from it.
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
  email: string | null;
};

export type AuthUser = CamperUser | AdminUser;

/** POST /api/auth/login */
export type LoginRequest = {
  /** LG ID for campers, email for admins. */
  identifier: string;
  password: string;
};

/** 200 from POST /api/auth/login and GET /api/auth/me */
export type SessionResponse = { user: AuthUser };

/** Shared error codes (BE-02). Every non-2xx body is an `ApiErrorBody`. */
export const API_ERROR_CODES = [
  "UNAUTHENTICATED",
  "INVALID_CREDENTIALS",
  "ACCOUNT_NOT_LINKED",
  "FORBIDDEN",
  "VALIDATION_ERROR",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export type ApiErrorBody = {
  error: { code: ApiErrorCode; message?: string };
};

/** Codes the client produces itself when there is no usable server reply. */
export type ClientErrorCode = "NETWORK_ERROR" | "UNKNOWN_ERROR";

export type AuthErrorCode = ApiErrorCode | ClientErrorCode;
