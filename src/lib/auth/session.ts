import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, type NextResponse } from "next/server";

import type { AuthUser } from "./types";

type Principal = { role: "camper" | "admin"; id: string };
const TTL_MS = { camper: 7 * 24 * 60 * 60 * 1000, admin: 24 * 60 * 60 * 1000 };
const COOKIE = "lg_passport_session";
const TABLE = "camper_login_sessions";
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;

export function authDatabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing auth database configuration");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function requestTokenHash(request: Request) {
  const token = new NextRequest(request.url, {
    headers: request.headers,
  }).cookies.get(COOKIE)?.value;
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? hash(token) : null;
}

// Call only after verifying the credentials and role of this principal.
export async function issueSession(
  response: NextResponse,
  principal: Principal,
  database = authDatabase(),
) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + TTL_MS[principal.role]);
  const { error } = await database.from(TABLE).insert({
    token_hash: hash(token),
    camper_id: principal.role === "camper" ? principal.id : null,
    admin_id: principal.role === "admin" ? principal.id : null,
    expires_at: expires.toISOString(),
  });
  if (principal.role === "camper" && error?.code === "PDA01") return false;
  if (error) throw new Error("Could not create session");
  response.cookies.set(COOKIE, token, {
    ...cookieOptions,
    expires: new Date(expires.getTime() + 7 * 86400000),
  });
  return true;
}

type SessionResult =
  | { status: "missing" }
  | { status: "expired" }
  | { status: "active"; user: AuthUser };

export async function readSession(
  request: NextRequest,
): Promise<SessionResult> {
  const tokenHash = requestTokenHash(request);
  if (!tokenHash) return { status: "missing" } as const;

  const database = authDatabase();
  const { data, error } = await database
    .from(TABLE)
    .select(
      "expires_at,camper:campers(id,lg_id,first_name,last_name,nickname,house_id,deactivated_at),admin:admins(id,role)",
    )
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (error) throw new Error("Could not read session");
  if (!data) return { status: "missing" } as const;
  if (
    !Number.isFinite(Date.parse(data.expires_at)) ||
    Date.parse(data.expires_at) <= Date.now()
  )
    return { status: "expired" } as const;

  // The foreign keys each reference at most one identity row.
  const camper = data.camper as unknown as {
    id: string;
    lg_id: string;
    first_name: string | null;
    last_name: string | null;
    nickname: string | null;
    house_id: string | null;
    deactivated_at: string | null;
  } | null;
  const admin = data.admin as unknown as {
    id: string;
    role: "staff" | "super_admin";
  } | null;
  if (camper) {
    if (camper.deactivated_at != null) return { status: "expired" };
    return {
      status: "active",
      user: {
        role: "camper",
        id: camper.id,
        lgId: camper.lg_id,
        firstName: camper.first_name,
        lastName: camper.last_name,
        nickname: camper.nickname,
        houseId: camper.house_id,
      },
    } as const;
  }
  if (admin) {
    return {
      status: "active",
      user: {
        role: "admin",
        id: admin.id,
        adminRole: admin.role,
      },
    } as const;
  }
  return { status: "missing" } as const;
}

export async function revokeSession(
  request: NextRequest,
  response: NextResponse,
) {
  const tokenHash = requestTokenHash(request);
  if (tokenHash) {
    const { error } = await authDatabase()
      .from(TABLE)
      .delete()
      .eq("token_hash", tokenHash);
    if (error) throw new Error("Could not revoke session");
  }
  clearSessionCookie(response);
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

// Only call after new credentials have been verified. Failure does not block login.
export async function revokePreviousSession(
  request: Request,
  database = authDatabase(),
) {
  const tokenHash = requestTokenHash(request);
  if (!tokenHash) return;
  try {
    const { error } = await database
      .from(TABLE)
      .delete()
      .eq("token_hash", tokenHash);
    if (error) throw new Error("Could not revoke previous session");
  } catch {
    console.warn("Previous session revocation failed during login");
  }
}
