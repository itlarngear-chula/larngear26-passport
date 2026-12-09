import { createHash, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import type { AuthErrorCode } from "@/lib/auth/errors";
import {
  parseCamperCredentials,
  verifyCamperCredentials,
} from "@/lib/auth/verify-camper";

export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };
const SESSION_COOKIE = "lg_passport_session";
const MAX_LOGIN_BODY_BYTES = 1024;

async function readLoginBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return { oversized: false, body: null } as const;

  const bytes = new Uint8Array(MAX_LOGIN_BODY_BYTES);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength > bytes.length - length) {
        void reader.cancel().catch(() => {});
        return { oversized: true } as const;
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
    const json = new TextDecoder("utf-8", { fatal: true }).decode(
      bytes.subarray(0, length),
    );
    return { oversized: false, body: JSON.parse(json) as unknown } as const;
  } catch {
    return { oversized: false, body: null } as const;
  } finally {
    reader.releaseLock();
  }
}

function fail(code: AuthErrorCode, status: number, retryAfter?: number) {
  const headers = new Headers(NO_STORE);
  if (retryAfter) headers.set("Retry-After", String(retryAfter));
  return NextResponse.json({ error: { code } }, { status, headers });
}

function clientIp(request: Request) {
  const trustedHeader = process.env.AUTH_TRUSTED_IP_HEADER;
  if (!trustedHeader && process.env.NODE_ENV === "development")
    return "127.0.0.1";
  const value = trustedHeader && request.headers.get(trustedHeader)?.trim();
  if (!value || !isIP(value)) throw new Error("Missing trusted client IP");
  // Canonicalize IPv6, including its IPv4-mapped form, for rate limit keys.
  if (isIP(value) === 4) return value;
  const canonical = new URL(`http://[${value}]`).hostname.slice(1, -1);
  const mapped = /^::ffff:([0-9a-f]+):([0-9a-f]+)$/.exec(canonical);
  if (!mapped) return canonical;
  const high = parseInt(mapped[1], 16);
  const low = parseInt(mapped[2], 16);
  return [high >> 8, high & 255, low >> 8, low & 255].join(".");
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

    async function consume(bucket: string, limit: number) {
      const { data, error } = await supabase.rpc(
        "consume_camper_login_attempt",
        {
          bucket_key: createHash("sha256").update(bucket).digest("hex"),
          max_attempts: limit,
        },
      );
      if (error || typeof data !== "number")
        throw new Error("Rate limiter unavailable");
      return data;
    }

    const ipRetry = await consume(`ip:${clientIp(request)}`, 30);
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
      const lgRetry = await consume(`lg:${lgId}`, 5);
      if (lgRetry) return fail("RATE_LIMITED", 429, lgRetry);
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

    const response = NextResponse.json({ user }, { headers: NO_STORE });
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
