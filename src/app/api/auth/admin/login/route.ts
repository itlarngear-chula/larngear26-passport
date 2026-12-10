import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { AUTH_NO_STORE, authError } from "@/lib/auth/guards";
import { clientIp, readLoginBody } from "@/lib/auth/login-request";
import { authDatabase, issueSession } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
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
      const { data, error } = await database.rpc(
        "consume_camper_login_attempt",
        {
          bucket_key: createHash("sha256").update(bucket).digest("hex"),
          max_attempts: maxAttempts,
        },
      );
      if (error || typeof data !== "number")
        throw new Error("Admin login rate limiter unavailable");
      if (data === 0) return null;
      const { response } = authError("RATE_LIMITED", 429);
      response.headers.set("Retry-After", String(data));
      return response;
    }

    const ip = clientIp(request);
    const ipLimit = await limit(`admin:ip:${ip}`, 30);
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

    const { data: admin, error: lookupError } = await database
      .from("admins")
      .select("id,auth_user_id,role")
      .eq("student_id", studentId)
      .maybeSingle();
    if (lookupError) throw new Error("Admin identity lookup failed");
    // Use a real, non-privileged Auth account as the fallback so Supabase
    // still performs password verification when the student ID is unknown.
    const { data: account, error: accountError } =
      await database.auth.admin.getUserById(
        admin?.auth_user_id ?? fallbackUserId,
      );
    if (accountError) throw new Error("Admin Auth account lookup failed");
    if (!account.user.email) return invalid();

    const passwordAuth = createClient(url, secretKey, {
      global: { headers: { "Sb-Forwarded-For": ip } },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const { data, error } = await passwordAuth.auth.signInWithPassword({
      email: account.user.email,
      password,
    });
    if (error) {
      if (error.status === 429) return authError("RATE_LIMITED", 429).response;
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
      !admin ||
      admin.auth_user_id === fallbackUserId ||
      data.user?.id !== admin.auth_user_id ||
      (admin.role !== "staff" && admin.role !== "super_admin")
    )
      return invalid();

    const user = {
      role: "admin",
      id: admin.id,
      adminRole: admin.role,
    } as const;
    const response = NextResponse.json({ user }, { headers: AUTH_NO_STORE });
    await issueSession(response, user, database);
    return response;
  } catch (error) {
    console.error("Admin login failed", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
