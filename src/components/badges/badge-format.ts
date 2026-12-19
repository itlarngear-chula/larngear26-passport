import type { CamperBadgeItem } from "@/types/badges";

/**
 * Formats an ISO-8601 timestamp into a Thai Buddhist-year date in Asia/Bangkok,
 * e.g. "22 ธ.ค. 2569".
 */
export function formatBadgeThaiDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(parsed);
  } catch {
    return iso;
  }
}

/**
 * Formats an ISO-8601 timestamp into a Thai Buddhist-year date + 24h time in
 * Asia/Bangkok, e.g. "22 ธ.ค. 2569 เวลา 14:32".
 */
export function formatBadgeThaiDateTime(
  iso: string | null | undefined,
): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  try {
    const datePart = formatBadgeThaiDate(iso);
    const timePart = new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(parsed);
    return `${datePart} เวลา ${timePart}`;
  } catch {
    return iso;
  }
}

/**
 * Splits badges into earned (most recent first, tie-broken by booth number)
 * and unearned (ascending booth number). Guarantees earned + unearned = total.
 */
export function splitEarnedAndUnearned(
  badges: ReadonlyArray<CamperBadgeItem>,
): {
  earned: Array<CamperBadgeItem>;
  unearned: Array<CamperBadgeItem>;
} {
  const earned: Array<CamperBadgeItem> = [];
  const unearned: Array<CamperBadgeItem> = [];

  for (const badge of badges) {
    if (badge.earned) {
      earned.push(badge);
    } else {
      unearned.push(badge);
    }
  }

  earned.sort((a, b) => {
    if (a.earnedAt && b.earnedAt) {
      const diff = Date.parse(b.earnedAt) - Date.parse(a.earnedAt);
      if (!Number.isNaN(diff) && diff !== 0) return diff;
    }
    return a.number - b.number;
  });

  unearned.sort((a, b) => a.number - b.number);

  return { earned, unearned };
}

/**
 * Returns up to `limit` (default 6) badges for the Profile "หลัก" preview grid:
 * earned badges first, then unearned badges in booth order.
 */
export function getPreviewBadges(
  badges: ReadonlyArray<CamperBadgeItem>,
  limit = 6,
): Array<CamperBadgeItem> {
  const { earned, unearned } = splitEarnedAndUnearned(badges);
  return [...earned, ...unearned].slice(0, Math.max(0, limit));
}

/**
 * Normalizes a typed booth code for display/submission: strips spaces/hyphens
 * and converts ASCII letters to uppercase.
 */
export function normalizeTypedBoothCode(raw: string): string {
  return raw.replace(/[\s-]+/g, "").toUpperCase();
}

/**
 * Extracts a badge QR token from either a deep-link scan URL
 * (e.g. "https://passport.larngear.org/badges/scan?token=XYZ") or a raw token.
 */
export function extractBadgeQrToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      const normalizedPath = parsed.pathname.replace(/\/+$/, "");
      if (normalizedPath.endsWith("/badges/scan")) {
        const token = parsed.searchParams.get("token")?.trim();
        if (token) return token;
      }
    }
  } catch {
    // Not a URL — treat as raw QR token
  }

  return trimmed;
}
