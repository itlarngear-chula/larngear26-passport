import { AuthError, isApiErrorCode } from "./errors";
import { isMockAuth, mockAuthApi } from "./mock";
import type {
  AdminLoginRequest,
  AuthUser,
  LoginRequest,
  SessionResponse,
} from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

// Without this, a server that never answers leaves every page loading.
const LOAD_TIMEOUT_MS = 10_000;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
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
    throw new AuthError("NETWORK_ERROR", null);
  }

  if (res.ok) {
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  const body: unknown = await res.json().catch(() => null);
  const err = (body as { error?: { code?: unknown; message?: string } })?.error;
  throw new AuthError(
    isApiErrorCode(err?.code) ? err.code : "UNKNOWN_ERROR",
    res.status,
    err?.message,
  );
}

const realAuthApi = {
  /**
   * Current session, or null when there is none (401 UNAUTHORIZED).
   * 401 SESSION_EXPIRED is thrown, not swallowed, so callers can tell an
   * expired session apart (it surfaces as `useAuth().error`).
   */
  async me(): Promise<AuthUser | null> {
    try {
      const { user } = await request<SessionResponse>("/api/auth/me", {
        signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
      });
      return user;
    } catch (e) {
      if (e instanceof AuthError && e.code === "UNAUTHORIZED") return null;
      throw e;
    }
  },

  /** Camper login. Admin login is a separate endpoint (FE-03). */
  async login(body: LoginRequest): Promise<AuthUser> {
    const { user } = await request<SessionResponse>("/api/auth/camper/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return user;
  },

  /**
   * Admin login. Unknown IDs, camper or other non-admin accounts and wrong
   * passwords all come back as 401 INVALID_CREDENTIALS.
   */
  async adminLogin(body: AdminLoginRequest): Promise<AuthUser> {
    const { user } = await request<SessionResponse>("/api/auth/admin/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return user;
  },

  async logout(): Promise<void> {
    await request<void>("/api/auth/logout", { method: "POST" });
  },
};

/** Typed client for /api/auth/*. Switches to the mock when the flag is set. */
export const authApi: typeof realAuthApi = isMockAuth
  ? mockAuthApi
  : realAuthApi;
