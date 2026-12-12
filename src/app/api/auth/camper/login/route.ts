import { createHash, randomBytes } from "node:crypto";
import {
  clientIp,
  ipRateLimitKey,
  readLoginBody,
  consumeLoginAttempt,
} from "@/lib/auth/login-request";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import type { ApiErrorCode, SessionResponse } from "@/lib/auth/types";
import {
  parseCamperCredentials,
  verifyCamperCredentials,
} from "@/lib/auth/verify-camper";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };
const SESSION_COOKIE = "lg_passport_session";
function fail(code: ApiErrorCode, status: number, retryAfter?: number) {
  const headers = new Headers(NO_STORE);
  if (retryAfter) headers.set("Retry-After", String(retryAfter));
  return NextResponse.json({ error: { code } }, { status, headers });
}

export async function POST(request: Request) {
  try {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const ttl = Number(process.env.CAMPER_SESSION_TTL_SECONDS);
    if (
      !url ||
      !key ||
      !Number.isSafeInteger(ttl) ||
      ttl <= 0 ||
      ttl > 86400 * 30
    ) {
      throw new Error("Invalid Camper login configuration");
    }
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const ipKey = ipRateLimitKey(clientIp(request));
    const ipRetry = await consumeLoginAttempt(supabase, `ip:${ipKey}`, 300);
    if (ipRetry) return fail("RATE_LIMITED", 429, ipRetry);

    const mediaType = request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();
    if (mediaType !== "application/json")
      return fail("INVALID_CREDENTIALS", 401);
    const parsed = await readLoginBody(request);
    if (parsed.oversized) return fail("PAYLOAD_TOO_LARGE", 413);
    const { body } = parsed;
    const identifier = (body as { identifier?: unknown } | null)?.identifier;
    const lgId = typeof identifier === "string" ? identifier.trim() : "";
    if (/^[a-zA-Z0-9_-]{2,32}$/.test(lgId)) {
      const lgRetry = await consumeLoginAttempt(
        supabase,
        `lg-ip:${lgId}:${ipKey}`,
        5,
      );
      if (lgRetry) return fail("RATE_LIMITED", 429, lgRetry);
      const dailyRetry = await consumeLoginAttempt(
        supabase,
        `lg-day:${lgId}`,
        20,
        86400,
      );
      if (dailyRetry) {
        // Do not log the LG ID, birth date, or request body.
        console.warn("Camper daily login limit reached");
        return fail("RATE_LIMITED", 429, dailyRetry);
      }
    }

    const credentials = parseCamperCredentials(body);
    if (!credentials) return fail("INVALID_CREDENTIALS", 401);

    const user = await verifyCamperCredentials(credentials, async (id) => {
      const { data, error } = await supabase
        .from("campers")
        .select(
          "id,lg_id,first_name,last_name,nickname,house_id,camper_login_credentials(birth_date)",
        )
        .eq("lg_id", id)
        .maybeSingle();
      if (error) throw new Error("Camper lookup failed");
      if (!data) return null;
      const credential = data.camper_login_credentials as
        { birth_date: string } | Array<{ birth_date: string }> | null;
      return {
        birthDate:
          (Array.isArray(credential) ? credential[0] : credential)
            ?.birth_date ?? null,
        identity: {
          role: "camper",
          id: data.id,
          lgId: data.lg_id,
          firstName: data.first_name,
          lastName: data.last_name,
          nickname: data.nickname,
          houseId: data.house_id,
        },
      };
    });
    if (!user) return fail("INVALID_CREDENTIALS", 401);

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + ttl * 1000);
    const { error } = await supabase.from("camper_login_sessions").insert({
      token_hash: createHash("sha256").update(token).digest("hex"),
      camper_id: user.id,
      expires_at: expiresAt.toISOString(),
    });
    if (error) throw new Error("Camper session could not be created");

    const response = NextResponse.json({ user } satisfies SessionResponse, {
      headers: NO_STORE,
    });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });
    return response;
  } catch (error) {
    console.error("Camper login failed", error);
    return fail("INTERNAL_ERROR", 500);
  }
}
