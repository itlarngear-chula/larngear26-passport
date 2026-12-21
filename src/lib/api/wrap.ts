import { isWrapMock, mockWrapApi } from "@/mocks/wrap/mock";
import {
  WrapApiError,
  isKnownWrapSlide,
  type AdminGenerateWrapRequest,
  type AdminGenerateWrapResponse,
  type AdminHouseWrapDetail,
  type AdminListWrapResponse,
  type AdminUpdateSnapshotRequest,
  type AdminWrapSettings,
  type MyWrapResponse,
  type WrapErrorCode,
  type WrapSlide,
  type WrapSnapshot,
} from "@/types/wrap";

const KNOWN_ERROR_CODES = new Set<string>([
  "UNAUTHORIZED",
  "FORBIDDEN",
  "SESSION_EXPIRED",
  "NOT_FOUND",
  "VALIDATION_ERROR",
  "CONFLICT",
  "INTERNAL_ERROR",
]);

function parseErrorCode(body: unknown, status: number): WrapErrorCode {
  if (typeof body === "object" && body !== null && "error" in body) {
    const err = (body as { error?: unknown }).error;
    if (typeof err === "object" && err !== null && "code" in err) {
      const code = (err as { code?: unknown }).code;
      if (typeof code === "string" && KNOWN_ERROR_CODES.has(code)) {
        return code as WrapErrorCode;
      }
    }
  }
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status >= 500) return "INTERNAL_ERROR";
  return "UNKNOWN_ERROR";
}

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

async function wrapRequest<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      credentials: "include",
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new WrapApiError("NETWORK_ERROR", null, "Network request failed");
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    // Non-JSON or empty response body
  }

  if (!response.ok) {
    const code = parseErrorCode(body, response.status);
    const errObj =
      typeof body === "object" && body !== null && "error" in body
        ? (
            body as {
              error?: { message?: string; details?: Record<string, unknown> };
            }
          ).error
        : undefined;
    throw new WrapApiError(
      code,
      response.status,
      errObj?.message,
      errObj?.details,
    );
  }

  return body as T;
}

/** Camper endpoint: `GET /api/wrap/me` */
export function getMyWrap(): Promise<MyWrapResponse> {
  if (isWrapMock) return mockWrapApi.getMyWrap();
  return wrapRequest<MyWrapResponse>("/api/wrap/me");
}

/** Admin endpoint: `GET /api/admin/wrap` */
export function adminListWrap(): Promise<AdminListWrapResponse> {
  if (isWrapMock) return mockWrapApi.adminListWrap();
  return wrapRequest<AdminListWrapResponse>("/api/admin/wrap");
}

/** Admin endpoint: `GET /api/admin/wrap/:houseId` */
export function adminGetHouseWrap(
  houseId: string,
): Promise<AdminHouseWrapDetail> {
  if (isWrapMock) return mockWrapApi.adminGetHouseWrap(houseId);
  return wrapRequest<AdminHouseWrapDetail>(
    `/api/admin/wrap/${encodeURIComponent(houseId)}`,
  );
}

/** Admin endpoint: `POST /api/admin/wrap/generate` */
export function adminGenerateWrap(
  input: AdminGenerateWrapRequest = {},
): Promise<AdminGenerateWrapResponse> {
  if (isWrapMock) return mockWrapApi.adminGenerateWrap(input);
  return wrapRequest<AdminGenerateWrapResponse>("/api/admin/wrap/generate", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** Admin endpoint: `PATCH /api/admin/wrap/snapshots/:id` */
export function adminUpdateSnapshot(
  snapshotId: string,
  patch: AdminUpdateSnapshotRequest,
): Promise<WrapSnapshot> {
  if (isWrapMock) return mockWrapApi.adminUpdateSnapshot(snapshotId, patch);
  return wrapRequest<WrapSnapshot>(
    `/api/admin/wrap/snapshots/${encodeURIComponent(snapshotId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    },
  );
}

/** Admin endpoint: `POST /api/admin/wrap/snapshots/:id/publish` */
export function adminPublish(snapshotId: string): Promise<WrapSnapshot> {
  if (isWrapMock) return mockWrapApi.adminPublish(snapshotId);
  return wrapRequest<WrapSnapshot>(
    `/api/admin/wrap/snapshots/${encodeURIComponent(snapshotId)}/publish`,
    { method: "POST" },
  );
}

/** Admin endpoint: `POST /api/admin/wrap/snapshots/:id/unpublish` */
export function adminUnpublish(snapshotId: string): Promise<WrapSnapshot> {
  if (isWrapMock) return mockWrapApi.adminUnpublish(snapshotId);
  return wrapRequest<WrapSnapshot>(
    `/api/admin/wrap/snapshots/${encodeURIComponent(snapshotId)}/unpublish`,
    { method: "POST" },
  );
}

/** Admin endpoint: `PATCH /api/admin/wrap/settings` */
export function adminUpdateSettings(
  settings: AdminWrapSettings,
): Promise<AdminWrapSettings> {
  if (isWrapMock) return mockWrapApi.adminUpdateSettings(settings);
  return wrapRequest<AdminWrapSettings>("/api/admin/wrap/settings", {
    method: "PATCH",
    body: JSON.stringify(settings),
  });
}

/**
 * Illustration asset keys associated with each known slide type so the
 * story viewer can preload the next slide's visual assets ahead of time.
 */
const SLIDE_ILLUSTRATION_ASSETS: Readonly<Record<string, Array<string>>> = {
  my_passport: ["/images/profile/share/paper.webp"],
  cover: [
    "/images/wrap/26.svg",
    "/images/wrap/wrap-wordmark.svg",
    "/images/wrap/cover-arc.svg",
    "/images/wrap/chevron-up.svg",
  ],
  camp_intro: [
    "/images/wrap/intro-ribbon.svg",
    "/images/wrap/star-four-points.svg",
  ],
  badges: [
    "/images/wrap/badge-pink.svg",
    "/images/wrap/badge-mint.svg",
    "/images/wrap/badge-lavender.svg",
  ],
  game_score: [
    "/images/wrap/score-ribbon-top.svg",
    "/images/wrap/score-glow-ellipse.svg",
    "/images/wrap/score-ribbon-bottom.svg",
    "/images/wrap/trophy.svg",
  ],
  house_messages: [
    "/images/wrap/tree-main.png",
    "/images/wrap/ornament-1.png",
    "/images/wrap/ornament-2.png",
    "/images/wrap/ornament-3.png",
    "/images/wrap/ornament-4.png",
    "/images/wrap/ornament-5.png",
    "/images/wrap/ornament-6.png",
  ],
  staff_letter: [
    "/images/wrap/envelope-closed.png",
    "/images/wrap/sparkle-overlay.png",
    "/images/wrap/envelope-back.svg",
    "/images/wrap/letter-paper.svg",
    "/images/wrap/envelope-front.svg",
  ],
  closing: [
    "/images/wrap/closing-planet.svg",
    "/images/wrap/constellation-lines.svg",
    "/images/wrap/constellation-stars.svg",
    "/images/wrap/house-icon-1.png",
    "/images/wrap/house-icon-2.png",
    "/images/wrap/house-icon-3.png",
    "/images/wrap/house-icon-4.png",
    "/images/wrap/house-icon-5.png",
    "/images/wrap/house-icon-6.png",
    "/images/wrap/house-icon-7.png",
    "/images/wrap/house-icon-8.png",
  ],
};

/**
 * Extracts deduplicated image asset URLs for a slide so `WrapViewer` can
 * preload the next slide cleanly without blocking rendering.
 */
export function getSlideAssetUrls(slide: WrapSlide | undefined): Array<string> {
  if (!slide || !isKnownWrapSlide(slide)) return [];
  const base = SLIDE_ILLUSTRATION_ASSETS[slide.type] ?? [];
  return Array.from(new Set(base));
}

/** Preloads image assets for a given slide in the browser (no-op on SSR). */
export function preloadWrapSlideAssets(slide: WrapSlide | undefined): void {
  if (typeof window === "undefined" || typeof Image === "undefined") return;
  for (const url of getSlideAssetUrls(slide)) {
    const img = new Image();
    img.src = url;
  }
}
