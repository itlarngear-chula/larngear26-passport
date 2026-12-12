import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import {
  clientIp,
  ipRateLimitKey,
  readLoginBody,
  consumeLoginAttempt,
} from "@/lib/auth/login-request";
import {
  authDatabase,
  issueSession,
  revokePreviousSession,
} from "@/lib/auth/session";

import type { AdminUser, SessionResponse } from "@/lib/auth/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;
  const invalid = () => authError("INVALID_CREDENTIALS", 401).response;

  try {
    const url = process.env.SUPABASE_URL;
    const secretKey = process.env.SUPABASE_AUTH_SECRET_KEY;
    const fallbackUserId =
      process.env.ADMIN_LOGIN_FALLBACK_USER_ID?.toLowerCase();
    if (
      !url ||
      !secretKey?.startsWith("sb_secret_") ||
      !fallbackUserId ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(fallbackUserId)
    )
      throw new Error("Missing Admin Auth configuration");
    const database = authDatabase();

    async function limit(bucket: string, maxAttempts: number) {
      const retry = await consumeLoginAttempt(database, bucket, maxAttempts);
      return retry ? authError("RATE_LIMITED", 429, retry).response : null;
    }

    const ip = clientIp(request);
    const ipLimit = await limit(`admin:ip:${ipRateLimitKey(ip)}`, 30);
    if (ipLimit) return ipLimit;
    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase() !== "application/json"
    )
      return invalid();

    const parsed = await readLoginBody(request);
    if (parsed.oversized) return authError("PAYLOAD_TOO_LARGE", 413).response;
    if (!parsed.body || typeof parsed.body !== "object") return invalid();
    const { identifier, password } = parsed.body as Record<string, unknown>;
    const studentId = typeof identifier === "string" ? identifier.trim() : "";
    if (!/^[0-9]{1,32}$/.test(studentId)) return invalid();
    const idLimit = await limit(`admin:student:${studentId}`, 5);
    if (idLimit) return idLimit;
    if (
      typeof password !== "string" ||
      !password ||
      Buffer.byteLength(password) > 72
    )
      return invalid();

    // Validate the same fallback for every valid request before looking up the
    // supplied student ID. A broken fallback must fail uniformly for all IDs.
    const { data: fallback, error: fallbackError } =
      await database.auth.admin.getUserById(fallbackUserId);
    if (fallbackError || !fallback.user?.email)
      throw new Error("Invalid Admin fallback account");
    const { data: fallbackAdmin, error: fallbackAdminError } = await database
      .from("admins")
      .select("id")
      .eq("auth_user_id", fallbackUserId)
      .maybeSingle();
    if (fallbackAdminError || fallbackAdmin)
      throw new Error("Admin fallback must be a non-Admin account");

    const { data: admin, error: lookupError } = await database
      .from("admins")
      .select("id,auth_user_id,role")
      .eq("student_id", studentId)
      .maybeSingle();
    if (lookupError) throw new Error("Admin identity lookup failed");
    // Keep the lookup count identical for known and unknown student IDs.
    // The initial fallback validation is separate from this per-request lookup.
    const { data: account, error: accountError } = await database.auth.admin
      .getUserById(admin?.auth_user_id ?? fallbackUserId)
      .catch(() => ({ data: { user: null }, error: true }));
    const usableAccount = !accountError && Boolean(account.user?.email);
    if (!usableAccount) console.warn("Admin account has no usable email");
    // Still perform password verification for broken accounts, but never grant
    // them an app session even if the fallback password somehow succeeds.
    const email = usableAccount ? account.user!.email! : fallback.user.email;

    const passwordAuth = createClient(url, secretKey, {
      global: { headers: { "Sb-Forwarded-For": ip } },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const { data, error } = await passwordAuth.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      if (error.status === 429) {
        // No student ID, email, IP, password or token in this diagnostic.
        console.warn(
          "Supabase Auth throttled an app-approved login; verify hosted IP address forwarding and upstream rate limits",
        );
        return authError("RATE_LIMITED", 429, 60).response;
      }
      if (error.status === 400 || error.status === 401 || error.status === 403)
        return invalid();
      throw new Error("Admin password verification unavailable");
    }
    const { error: signOutError } = await passwordAuth.auth.signOut({
      scope: "local",
    });
    if (signOutError)
      throw new Error("Could not close password verification session");
    if (
      !usableAccount ||
      !admin ||
      admin.auth_user_id === fallbackUserId ||
      data.user?.id !== admin.auth_user_id ||
      (admin.role !== "staff" && admin.role !== "super_admin")
    )
      return invalid();

    const user: AdminUser = {
      role: "admin",
      id: admin.id,
      adminRole: admin.role,
    };
    const response = NextResponse.json({ user } satisfies SessionResponse, {
      headers: AUTH_NO_STORE,
    });
    await revokePreviousSession(request, database);
    await issueSession(response, user, database);
    return response;
  } catch (error) {
    console.error("Admin login failed", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
