import { AuthError } from "./errors";
import type {
  AdminLoginRequest,
  AdminUser,
  AuthUser,
  CamperUser,
  LoginRequest,
} from "./types";

/**
 * Mock auth backend, enabled with NEXT_PUBLIC_AUTH_MOCK:
 *   "true"   - mock on, starts signed out
 *   "camper" - mock on, starts signed in as the mock camper
 *   "admin"  - mock on, starts signed in as the mock admin
 * Anything else (or unset) uses the real API. Never on in production builds.
 *
 * The session lives in localStorage so it survives a page refresh.
 * Login is camper-only, like the real endpoint: any identifier signs in as
 * the mock camper. Like the real endpoint, anything that isn't eight digits,
 * and the "wrong" date 00000000, gives INVALID_CREDENTIALS. The mock admin is reachable only via the flag.
 */

const MOCK_FLAG = process.env.NEXT_PUBLIC_AUTH_MOCK;
const STORAGE_KEY = "lg26:mock-session";
const LATENCY_MS = 300;

export const isMockAuth =
  process.env.NODE_ENV !== "production" &&
  (MOCK_FLAG === "true" || MOCK_FLAG === "camper" || MOCK_FLAG === "admin");

export const MOCK_CAMPER: CamperUser = {
  role: "camper",
  id: "00000000-0000-4000-8000-000000000001",
  lgId: "LG26-001",
  firstName: "Mock",
  lastName: "Camper",
  nickname: "Mocky",
  houseId: "00000000-0000-4000-8000-0000000000a1",
};

export const MOCK_ADMIN: AdminUser = {
  role: "admin",
  id: "00000000-0000-4000-8000-000000000002",
  adminRole: "super_admin",
};

const delay = () => new Promise((r) => setTimeout(r, LATENCY_MS));

function readSession(): AuthUser | null {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    // First visit: honour the starting role from the flag.
    if (MOCK_FLAG === "camper") return MOCK_CAMPER;
    if (MOCK_FLAG === "admin") return MOCK_ADMIN;
    return null;
  }
  try {
    return JSON.parse(raw) as AuthUser | null;
  } catch {
    return null;
  }
}

function writeSession(user: AuthUser | null) {
  // Store an explicit null on logout so the starting role isn't re-applied.
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
}

export const mockAuthApi = {
  async me(): Promise<AuthUser | null> {
    await delay();
    return readSession();
  },

  async login({ identifier, password }: LoginRequest): Promise<AuthUser> {
    await delay();
    const id = identifier.trim();
    // The real endpoint answers bad input and a mismatch the same way.
    if (!id || !/^[0-9]{8}$/.test(password) || password === "00000000") {
      throw new AuthError("INVALID_CREDENTIALS", 401);
    }

    const user: AuthUser = { ...MOCK_CAMPER, lgId: id };
    writeSession(user);
    return user;
  },

  /**
   * Admin login: any 1–32 digit student ID signs in as the mock admin.
   * Like the real endpoint, a non-numeric ID (e.g. a camper's LG ID), an
   * empty password or the password "wrong" gives INVALID_CREDENTIALS.
   */
  async adminLogin({
    identifier,
    password,
  }: AdminLoginRequest): Promise<AuthUser> {
    await delay();
    if (
      !/^[0-9]{1,32}$/.test(identifier.trim()) ||
      !password ||
      password === "wrong"
    ) {
      throw new AuthError("INVALID_CREDENTIALS", 401);
    }
    writeSession(MOCK_ADMIN);
    return MOCK_ADMIN;
  },

  async logout(): Promise<void> {
    await delay();
    writeSession(null);
  },
};
