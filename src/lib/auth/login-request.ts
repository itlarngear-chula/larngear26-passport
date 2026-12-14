import { isIP } from "node:net";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_LOGIN_BODY_BYTES = 1024;

export async function readLoginBody(
  request: Request,
  maxBytes = MAX_LOGIN_BODY_BYTES,
) {
  const reader = request.body?.getReader();
  if (!reader) return { oversized: false, body: null } as const;

  const bytes = new Uint8Array(maxBytes);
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

export function clientIp(request: Request) {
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

// Preserve the full address for upstream Auth; group only rate-limit keys.
export function ipRateLimitKey(ip: string) {
  if (isIP(ip) !== 6) return ip;
  const [head, tail = ""] = ip.split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const full = [...h, ...Array(8 - h.length - t.length).fill("0"), ...t];
  return `${full.slice(0, 4).join(":")}::/64`;
}

export async function consumeLoginAttempt(
  database: SupabaseClient,
  bucket: string,
  maxAttempts: number,
  windowSeconds = 900,
): Promise<number> {
  const { data, error } = await database.rpc("consume_camper_login_attempt", {
    bucket_key: createHash("sha256").update(bucket).digest("hex"),
    max_attempts: maxAttempts,
    window_seconds: windowSeconds,
  });
  if (error || !Number.isSafeInteger(data) || data < 0)
    throw new Error("Login rate limiter unavailable");
  return data;
}
