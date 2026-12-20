import { isBadgesMock, mockBadgesApi } from "@/mocks/badges/mock";
import {
  BadgeApiError,
  isKnownBadgeScanStatus,
  type AdminBadgeBoothListResponse,
  type AdminBadgeSummaryResponse,
  type AdminRegenerateQrResponse,
  type AdminUpdateBoothRequest,
  type AdminUpdateBoothResponse,
  type BadgeErrorCode,
  type BadgeScanResponse,
  type CamperBadgeCollectionResponse,
  type ScanBadgeRequest,
  type ScannedBadgePayload,
} from "@/types/badges";

// Without this, a server that never answers leaves the badges loading.
const LOAD_TIMEOUT_MS = 10_000;

interface RawErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown>;
  };
}

interface RawScanBody {
  status?: unknown;
  badge?: unknown;
  retryAfter?: unknown;
  error?: RawErrorBody["error"];
}

const KNOWN_ERROR_CODES = new Set<BadgeErrorCode>([
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "SESSION_EXPIRED",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "PAYLOAD_TOO_LARGE",
  "INTERNAL_ERROR",
]);

function normalizeDetails(
  raw: Record<string, unknown> | undefined,
): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") {
      result[key] = value;
    } else if (Array.isArray(value) && typeof value[0] === "string") {
      result[key] = value[0];
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function mapStatusToErrorCode(status: number): BadgeErrorCode {
  if (status === 400) return "VALIDATION_ERROR";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 413) return "PAYLOAD_TOO_LARGE";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 500) return "INTERNAL_ERROR";
  return "UNKNOWN_ERROR";
}

function parseRetryAfterHeader(header: string | null): number | undefined {
  if (!header) return undefined;
  const parsed = Number.parseInt(header, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function resolveBadgesApiUrl(path: string): string {
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  return `${baseUrl}${path}`;
}

function buildApiError(
  status: number,
  statusText: string,
  parsed: unknown,
  retryAfterHeader: string | null,
): BadgeApiError {
  const body = (parsed ?? {}) as RawErrorBody;
  const rawCode = body.error?.code;
  const code: BadgeErrorCode =
    typeof rawCode === "string" &&
    KNOWN_ERROR_CODES.has(rawCode as BadgeErrorCode)
      ? (rawCode as BadgeErrorCode)
      : mapStatusToErrorCode(status);

  return new BadgeApiError(
    code,
    status,
    body.error?.message ?? statusText,
    normalizeDetails(body.error?.details),
    parseRetryAfterHeader(retryAfterHeader),
  );
}

async function fetchJson(
  path: string,
  init: RequestInit = {},
): Promise<{ response: Response; parsed: unknown; parseFailed: boolean }> {
  let response: Response;
  try {
    response = await fetch(resolveBadgesApiUrl(path), {
      ...init,
      credentials: "include",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    throw new BadgeApiError(
      "NETWORK_ERROR",
      null,
      error instanceof Error ? error.message : "Network error",
    );
  }

  let parsed: unknown = null;
  let parseFailed = false;
  if (response.status !== 204) {
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
      parseFailed = true;
    }
  }

  return { response, parsed, parseFailed };
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const { response, parsed, parseFailed } = await fetchJson(path, init);
  if (!response.ok) {
    throw buildApiError(
      response.status,
      response.statusText,
      parsed,
      response.headers.get("retry-after"),
    );
  }
  if (response.status !== 204 && parseFailed) {
    throw new BadgeApiError(
      "UNKNOWN_ERROR",
      response.status,
      "Invalid JSON response",
    );
  }
  return parsed as T;
}

function isScannedBadgePayload(value: unknown): value is ScannedBadgePayload {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === "string" &&
    typeof record.number === "number" &&
    typeof record.name === "string" &&
    typeof record.abbreviation === "string" &&
    typeof record.earnedAt === "string"
  );
}

export async function getMyBadges(): Promise<CamperBadgeCollectionResponse> {
  if (isBadgesMock()) {
    return mockBadgesApi.getMyBadges();
  }
  return requestJson<CamperBadgeCollectionResponse>("/api/badges/me", {
    method: "GET",
    signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
  });
}

/**
 * Submits a QR scan or manual booth code.
 * Domain scan outcomes (`success`, `already_collected`, `invalid`, `inactive`,
 * `rate_limited`, `no_house`) are returned cleanly as `BadgeScanResponse`,
 * while auth, validation, network, and server errors throw `BadgeApiError`.
 * Unrecognized `status` strings from newer servers safely map to `"unknown"`.
 */
export async function scanBadge(
  input: ScanBadgeRequest,
): Promise<BadgeScanResponse> {
  if (isBadgesMock()) {
    return mockBadgesApi.scanBadge(input);
  }

  const { response, parsed, parseFailed } = await fetchJson(
    "/api/badges/scan",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );

  const isDomainHttpStatus =
    response.ok ||
    response.status === 400 ||
    response.status === 409 ||
    response.status === 429;

  if (!isDomainHttpStatus) {
    throw buildApiError(
      response.status,
      response.statusText,
      parsed,
      response.headers.get("retry-after"),
    );
  }

  const body =
    typeof parsed === "object" && parsed !== null
      ? (parsed as RawScanBody)
      : null;

  if (body && typeof body.status === "string" && !body.error) {
    const status = isKnownBadgeScanStatus(body.status)
      ? body.status
      : response.ok
        ? "unknown"
        : null;
    if (status) {
      const retryAfter =
        typeof body.retryAfter === "number" &&
        Number.isSafeInteger(body.retryAfter) &&
        body.retryAfter > 0
          ? body.retryAfter
          : parseRetryAfterHeader(response.headers.get("retry-after"));

      return {
        status,
        badge: isScannedBadgePayload(body.badge) ? body.badge : null,
        ...(retryAfter !== undefined ? { retryAfter } : {}),
      };
    }
  }

  if (!response.ok) {
    throw buildApiError(
      response.status,
      response.statusText,
      parsed,
      response.headers.get("retry-after"),
    );
  }

  if (response.status !== 204 && parseFailed) {
    throw new BadgeApiError(
      "UNKNOWN_ERROR",
      response.status,
      "Invalid JSON response",
    );
  }

  return { status: "unknown", badge: null };
}

export async function adminListBooths(): Promise<AdminBadgeBoothListResponse> {
  if (isBadgesMock()) {
    return mockBadgesApi.adminListBooths();
  }
  return requestJson<AdminBadgeBoothListResponse>("/api/admin/badges/booths", {
    method: "GET",
  });
}

export async function adminUpdateBooth(
  boothId: string,
  patch: AdminUpdateBoothRequest,
): Promise<AdminUpdateBoothResponse> {
  if (isBadgesMock()) {
    return mockBadgesApi.adminUpdateBooth(boothId, patch);
  }
  return requestJson<AdminUpdateBoothResponse>(
    `/api/admin/badges/booths/${encodeURIComponent(boothId)}`,
    {
      method: "PUT",
      body: JSON.stringify(patch),
    },
  );
}

export async function adminRegenerateQr(
  boothId: string,
): Promise<AdminRegenerateQrResponse> {
  if (isBadgesMock()) {
    return mockBadgesApi.adminRegenerateQr(boothId);
  }
  return requestJson<AdminRegenerateQrResponse>(
    `/api/admin/badges/booths/${encodeURIComponent(boothId)}/qr`,
    {
      method: "POST",
    },
  );
}

export async function adminGetBadgeSummary(): Promise<AdminBadgeSummaryResponse> {
  if (isBadgesMock()) {
    return mockBadgesApi.adminGetBadgeSummary();
  }
  return requestJson<AdminBadgeSummaryResponse>("/api/admin/badges/summary", {
    method: "GET",
  });
}
