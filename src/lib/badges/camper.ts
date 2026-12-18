import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { consumeLoginAttempt } from "@/lib/auth/login-request";

export type BadgeScanMethod = "qr" | "manual";

export type BadgeScanStatus =
  | "success"
  | "already_collected"
  | "invalid"
  | "inactive"
  | "rate_limited"
  | "no_house";

export interface CamperBadgeItem {
  id: string;
  number: number;
  name: string;
  abbreviation: string;
  badgeImage: string | null;
  isActive: boolean;
  earned: boolean;
  earnedAt: string | null;
}

export interface CamperBadgeCollectionResponse {
  earnedCount: number;
  totalCount: number;
  badges: Array<CamperBadgeItem>;
}

export interface ScannedBadgePayload {
  id: string;
  number: number;
  name: string;
  abbreviation: string;
  badgeImage: string | null;
  earnedAt: string;
}

export interface BadgeScanResponseBody {
  status: BadgeScanStatus;
  badge: ScannedBadgePayload | null;
  retryAfter?: number;
}

export interface BadgeScanOutcome {
  httpStatus: 200 | 201 | 400 | 409 | 429;
  body: BadgeScanResponseBody;
  retryAfter?: number;
}

export interface PublicBoothRow {
  id: string;
  number: number;
  name: string;
  abbreviation: string;
  badge_image: string | null;
  is_active: boolean;
}

export interface CamperScanRow {
  booth_id: string;
  scanned_at: string;
}

export const BADGE_SCAN_LIMITS = {
  generalMaxAttempts: 1,
  generalWindowSeconds: 1,
  manualWrongMaxAttempts: 5,
  manualWrongWindowSeconds: 60,
  maxCodeLength: 128,
} as const;

const MANUAL_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

export function normalizeManualCode(raw: string): string {
  return raw.replace(/[\s-]+/g, "").toUpperCase();
}

export function isValidManualCodeFormat(normalized: string): boolean {
  return MANUAL_CODE_PATTERN.test(normalized);
}

export function parseScanBadgeInput(
  body: unknown,
):
  | { ok: true; value: { code: string; method: BadgeScanMethod } }
  | { ok: false; details: Record<string, string> } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {
      ok: false,
      details: { _body: "Request body must be a JSON object." },
    };
  }

  const record = body as Record<string, unknown>;
  const details: Record<string, string> = {};

  if (record.method !== "qr" && record.method !== "manual") {
    details.method = 'method must be "qr" or "manual".';
  }

  if (typeof record.code !== "string") {
    details.code = "code must be a non-empty string.";
  } else if (record.code.includes("\0")) {
    details.code = "code contains invalid characters.";
  } else {
    const trimmed = record.code.trim();
    if (!trimmed) {
      details.code = "code must not be empty.";
    } else if (trimmed.length > BADGE_SCAN_LIMITS.maxCodeLength) {
      details.code = `code must be at most ${BADGE_SCAN_LIMITS.maxCodeLength} characters.`;
    }
  }

  if (Object.keys(details).length > 0) {
    return { ok: false, details };
  }

  return {
    ok: true,
    value: {
      code: (record.code as string).trim(),
      method: record.method as BadgeScanMethod,
    },
  };
}

/**
 * Combines public booth metadata with a camper's own scans.
 * Earned badges appear first (most recent first, tie-broken by booth number),
 * followed by unearned badges in ascending booth number order.
 * Only public fields are copied so secrets can never leak into responses.
 */
export function buildCamperBadgeCollection(
  booths: ReadonlyArray<PublicBoothRow>,
  scans: ReadonlyArray<CamperScanRow>,
): CamperBadgeCollectionResponse {
  const scanByBoothId = new Map<string, string>();
  for (const scan of scans) {
    if (!scanByBoothId.has(scan.booth_id)) {
      scanByBoothId.set(scan.booth_id, scan.scanned_at);
    }
  }

  const items: Array<CamperBadgeItem> = booths.map((booth) => {
    const earnedAt = scanByBoothId.get(booth.id) ?? null;
    return {
      id: booth.id,
      number: booth.number,
      name: booth.name,
      abbreviation: booth.abbreviation,
      badgeImage: booth.badge_image,
      isActive: booth.is_active,
      earned: earnedAt !== null,
      earnedAt,
    };
  });

  items.sort((a, b) => {
    if (a.earned !== b.earned) return a.earned ? -1 : 1;
    if (a.earned && b.earned && a.earnedAt && b.earnedAt) {
      const timeDiff = Date.parse(b.earnedAt) - Date.parse(a.earnedAt);
      if (timeDiff !== 0) return timeDiff;
    }
    return a.number - b.number;
  });

  const earnedCount = items.reduce(
    (count, item) => count + (item.earned ? 1 : 0),
    0,
  );

  return {
    earnedCount,
    totalCount: items.length,
    badges: items,
  };
}

export async function fetchCamperBadgeCollection(
  database: SupabaseClient,
  camperId: string,
): Promise<CamperBadgeCollectionResponse> {
  const [boothsRes, scansRes] = await Promise.all([
    database
      .from("badge_booths_public")
      .select("id, number, name, abbreviation, badge_image, is_active")
      .order("number", { ascending: true }),
    database
      .from("badge_scans")
      .select("booth_id, scanned_at")
      .eq("camper_id", camperId),
  ]);

  if (boothsRes.error) {
    throw new Error(`Failed to fetch badge booths: ${boothsRes.error.message}`);
  }
  if (scansRes.error) {
    throw new Error(`Failed to fetch camper scans: ${scansRes.error.message}`);
  }

  return buildCamperBadgeCollection(
    (boothsRes.data ?? []) as Array<PublicBoothRow>,
    (scansRes.data ?? []) as Array<CamperScanRow>,
  );
}

function hashRateLimitBucket(bucket: string): string {
  return createHash("sha256").update(bucket).digest("hex");
}

export interface BadgeScanRepository {
  consumeRateLimit(
    bucket: string,
    maxAttempts: number,
    windowSeconds: number,
  ): Promise<number>;
  getActiveLockoutSeconds(bucket: string, maxAttempts: number): Promise<number>;
  findBoothByQrToken(qrToken: string): Promise<PublicBoothRow | null>;
  findBoothByManualCode(manualCode: string): Promise<PublicBoothRow | null>;
  insertScan(input: {
    camperId: string;
    houseId: string;
    boothId: string;
  }): Promise<
    { status: "inserted"; scannedAt: string } | { status: "duplicate" }
  >;
  findExistingScanTime(
    camperId: string,
    boothId: string,
  ): Promise<string | null>;
}

export function createSupabaseBadgeRepository(
  database: SupabaseClient,
): BadgeScanRepository {
  return {
    async consumeRateLimit(bucket, maxAttempts, windowSeconds) {
      return consumeLoginAttempt(database, bucket, maxAttempts, windowSeconds);
    },

    async getActiveLockoutSeconds(bucket, maxAttempts) {
      const hashed = hashRateLimitBucket(bucket);
      const { data, error } = await database
        .from("camper_login_limits")
        .select("attempts, expires_at")
        .eq("key", hashed)
        .maybeSingle();

      if (error) {
        throw new Error(
          `Failed to check manual code lockout: ${error.message}`,
        );
      }
      if (!data || data.attempts < maxAttempts) return 0;

      const remainingMs = Date.parse(data.expires_at) - Date.now();
      if (Number.isNaN(remainingMs) || remainingMs <= 0) return 0;
      return Math.max(1, Math.ceil(remainingMs / 1000));
    },

    async findBoothByQrToken(qrToken) {
      const { data, error } = await database
        .from("badge_booths")
        .select("id, number, name, abbreviation, badge_image, is_active")
        .eq("qr_token", qrToken)
        .maybeSingle();
      if (error) {
        throw new Error(
          `Failed to look up booth by QR token: ${error.message}`,
        );
      }
      return (data as PublicBoothRow | null) ?? null;
    },

    async findBoothByManualCode(manualCode) {
      const { data, error } = await database
        .from("badge_booths")
        .select("id, number, name, abbreviation, badge_image, is_active")
        .eq("manual_code", manualCode)
        .maybeSingle();
      if (error) {
        throw new Error(
          `Failed to look up booth by manual code: ${error.message}`,
        );
      }
      return (data as PublicBoothRow | null) ?? null;
    },

    async insertScan({ camperId, houseId, boothId }) {
      const { data, error } = await database
        .from("badge_scans")
        .insert({
          camper_id: camperId,
          house_id: houseId,
          booth_id: boothId,
        })
        .select("scanned_at")
        .single();

      if (error) {
        if (error.code === "23505") {
          return { status: "duplicate" };
        }
        throw new Error(`Failed to record badge scan: ${error.message}`);
      }

      return { status: "inserted", scannedAt: data.scanned_at as string };
    },

    async findExistingScanTime(camperId, boothId) {
      const { data, error } = await database
        .from("badge_scans")
        .select("scanned_at")
        .eq("camper_id", camperId)
        .eq("booth_id", boothId)
        .maybeSingle();
      if (error) {
        throw new Error(`Failed to read existing badge scan: ${error.message}`);
      }
      return (data?.scanned_at as string | undefined) ?? null;
    },
  };
}

function toScannedBadgePayload(
  booth: PublicBoothRow,
  earnedAt: string,
): ScannedBadgePayload {
  return {
    id: booth.id,
    number: booth.number,
    name: booth.name,
    abbreviation: booth.abbreviation,
    badgeImage: booth.badge_image,
    earnedAt,
  };
}

async function resolveBoothByCode(
  repo: BadgeScanRepository,
  code: string,
  method: BadgeScanMethod,
): Promise<PublicBoothRow | null> {
  const normalizedManual = normalizeManualCode(code);
  const looksLikeManual = isValidManualCodeFormat(normalizedManual);

  if (method === "manual") {
    if (looksLikeManual) {
      const byManual = await repo.findBoothByManualCode(normalizedManual);
      if (byManual) return byManual;
    }
    return repo.findBoothByQrToken(code);
  }

  const byQr = await repo.findBoothByQrToken(code);
  if (byQr) return byQr;
  if (looksLikeManual) {
    return repo.findBoothByManualCode(normalizedManual);
  }
  return null;
}

export async function processCamperBadgeScan(
  repo: BadgeScanRepository,
  input: {
    camperId: string;
    houseId: string | null;
    code: string;
    method: BadgeScanMethod;
  },
): Promise<BadgeScanOutcome> {
  if (!input.houseId) {
    return {
      httpStatus: 409,
      body: { status: "no_house", badge: null },
    };
  }

  const generalRetry = await repo.consumeRateLimit(
    `badge:scan:${input.camperId}`,
    BADGE_SCAN_LIMITS.generalMaxAttempts,
    BADGE_SCAN_LIMITS.generalWindowSeconds,
  );
  if (generalRetry > 0) {
    return {
      httpStatus: 429,
      retryAfter: generalRetry,
      body: {
        status: "rate_limited",
        badge: null,
        retryAfter: generalRetry,
      },
    };
  }

  const normalizedManual = normalizeManualCode(input.code);
  const enforcesManualLockout =
    input.method === "manual" || isValidManualCodeFormat(normalizedManual);
  const manualWrongBucket = `badge:manual-wrong:${input.camperId}`;

  if (enforcesManualLockout) {
    const lockout = await repo.getActiveLockoutSeconds(
      manualWrongBucket,
      BADGE_SCAN_LIMITS.manualWrongMaxAttempts,
    );
    if (lockout > 0) {
      return {
        httpStatus: 429,
        retryAfter: lockout,
        body: {
          status: "rate_limited",
          badge: null,
          retryAfter: lockout,
        },
      };
    }
  }

  const booth = await resolveBoothByCode(repo, input.code, input.method);
  if (!booth) {
    if (enforcesManualLockout) {
      const manualRetry = await repo.consumeRateLimit(
        manualWrongBucket,
        BADGE_SCAN_LIMITS.manualWrongMaxAttempts,
        BADGE_SCAN_LIMITS.manualWrongWindowSeconds,
      );
      if (manualRetry > 0) {
        return {
          httpStatus: 429,
          retryAfter: manualRetry,
          body: {
            status: "rate_limited",
            badge: null,
            retryAfter: manualRetry,
          },
        };
      }
    }
    return {
      httpStatus: 400,
      body: { status: "invalid", badge: null },
    };
  }

  if (!booth.is_active) {
    return {
      httpStatus: 409,
      body: { status: "inactive", badge: null },
    };
  }

  const insertResult = await repo.insertScan({
    camperId: input.camperId,
    houseId: input.houseId,
    boothId: booth.id,
  });

  if (insertResult.status === "inserted") {
    return {
      httpStatus: 201,
      body: {
        status: "success",
        badge: toScannedBadgePayload(booth, insertResult.scannedAt),
      },
    };
  }

  const existingTime =
    (await repo.findExistingScanTime(input.camperId, booth.id)) ??
    new Date().toISOString();

  return {
    httpStatus: 200,
    body: {
      status: "already_collected",
      badge: toScannedBadgePayload(booth, existingTime),
    },
  };
}
