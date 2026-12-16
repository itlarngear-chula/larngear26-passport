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
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { NextResponse } from "next/server";
import type { ApiErrorCode, SessionResponse } from "@/lib/auth/types";
import {
  parseCamperCredentials,
  verifyCamperCredentials,
} from "@/lib/auth/verify-camper";

export const runtime = "nodejs";

function fail(code: ApiErrorCode, status: number, retryAfter?: number) {
  return authError(code, status, retryAfter).response;
}

export async function POST(request: Request) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;
  try {
    const supabase = authDatabase();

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
        .is("deactivated_at", null)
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

    const response = NextResponse.json({ user } satisfies SessionResponse, {
      headers: AUTH_NO_STORE,
    });
    if (!(await issueSession(response, user, supabase))) {
      return fail("INVALID_CREDENTIALS", 401);
    }
    await revokePreviousSession(request, supabase);
    return response;
  } catch (error) {
    console.error("Camper login failed", error);
    return fail("INTERNAL_ERROR", 500);
  }
}
