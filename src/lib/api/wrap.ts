import type { WrapVideoMime } from "@/lib/wrap/media";
import type {
  WrapPhotoUploadResponse,
  WrapVideoUploadResponse,
} from "@/lib/wrap/media-upload";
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
  "PAYLOAD_TOO_LARGE",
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
        // FormData sets its own multipart Content-Type.
        ...(typeof init?.body === "string"
          ? { "Content-Type": "application/json" }
          : {}),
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
 * Admin endpoint: `POST /api/admin/wrap/media/photos`. Returns the photo's
 * public URL for a memories slide. Mock mode keeps the file in the browser.
 */
export async function adminUploadWrapPhoto(
  houseId: string,
  file: File,
): Promise<string> {
  if (isWrapMock) return URL.createObjectURL(file);
  const form = new FormData();
  form.set("houseId", houseId);
  form.set("file", file);
  const { url } = await wrapRequest<WrapPhotoUploadResponse>(
    "/api/admin/wrap/media/photos",
    { method: "POST", body: form },
  );
  return url;
}

/**
 * Uploads the Staff video straight to storage through a one-time signed URL
 * from `POST /api/admin/wrap/media/video`, then returns its public URL.
 */
export async function adminUploadWrapVideo(
  houseId: string,
  file: File,
  contentType: WrapVideoMime,
): Promise<string> {
  if (isWrapMock) return URL.createObjectURL(file);
  const { uploadUrl, url } = await wrapRequest<WrapVideoUploadResponse>(
    "/api/admin/wrap/media/video",
    {
      method: "POST",
      body: JSON.stringify({
        houseId,
        contentType,
        size: file.size,
      }),
    },
  );

  let response: Response;
  try {
    response = await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "max-age=31536000",
        "x-upsert": "false",
      },
      body: file,
    });
  } catch {
    throw new WrapApiError("NETWORK_ERROR", null, "Network request failed");
  }
  if (!response.ok) {
    throw new WrapApiError(
      response.status === 413 ? "PAYLOAD_TOO_LARGE" : "UNKNOWN_ERROR",
      response.status,
      "Video upload failed",
    );
  }
  return url;
}

/**
 * Illustration asset keys associated with each known slide type so the
 * story viewer can preload the next slide's visual assets ahead of time.
 */
const V2 = "/images/wrap/v2";

const SLIDE_ILLUSTRATION_ASSETS: Readonly<Record<string, Array<string>>> = {
  cover: [`${V2}/scorpion.png`, `${V2}/lion.png`],
  camp_intro: [`${V2}/ribbon-days-wide.svg`],
  badges: [],
  my_passport: [`${V2}/stamp.png`],
  game_score: [],
  leaderboard: [],
  memories: [
    `${V2}/star-flare.png`,
    `${V2}/warm-glow.png`,
    `${V2}/constellation-1.png`,
    `${V2}/constellation-2.png`,
    `${V2}/constellation-3.png`,
    `${V2}/constellation-4.png`,
    `${V2}/sparkle.png`,
  ],
  house_messages: [
    `${V2}/tree.webp`,
    `${V2}/bells.webp`,
    `${V2}/stocking.webp`,
    `${V2}/candy-cane.webp`,
    `${V2}/letter.webp`,
    `${V2}/snowman.webp`,
  ],
  staff_letter: [],
  closing: [`${V2}/planet.webp`],
};

/**
 * Extracts deduplicated image asset URLs for a slide so `WrapViewer` can
 * preload the next slide cleanly without blocking rendering.
 */
export function getSlideAssetUrls(slide: WrapSlide | undefined): Array<string> {
  if (!slide || !isKnownWrapSlide(slide)) return [];
  const urls = [...(SLIDE_ILLUSTRATION_ASSETS[slide.type] ?? [])];
  if (slide.type === "my_passport") {
    for (const stamp of slide.stamps)
      if (stamp.badgeImage) urls.push(stamp.badgeImage);
  } else if (slide.type === "memories") {
    for (const photo of slide.photos)
      if (photo.imageUrl) urls.push(photo.imageUrl);
  } else if (slide.type === "staff_letter" && slide.posterUrl) {
    urls.push(slide.posterUrl);
  }
  return Array.from(new Set(urls));
}

/**
 * Uploaded photos and the video cover, to start loading as soon as the Wrap
 * opens so they are ready on slow connections. Resized photos are small
 * (about 200 KB each), so this costs little.
 */
export function getEarlyWrapAssetUrls(
  slides: ReadonlyArray<WrapSlide>,
): Array<string> {
  const urls: Array<string> = [];
  for (const slide of slides) {
    if (slide.hidden || !isKnownWrapSlide(slide)) continue;
    if (slide.type === "memories") {
      for (const photo of slide.photos)
        if (photo.imageUrl) urls.push(photo.imageUrl);
    } else if (slide.type === "staff_letter" && slide.posterUrl) {
      urls.push(slide.posterUrl);
    }
  }
  return Array.from(new Set(urls));
}

function preloadImages(urls: ReadonlyArray<string>): void {
  if (typeof window === "undefined" || typeof Image === "undefined") return;
  for (const url of urls) {
    const img = new Image();
    img.src = url;
  }
}

/** Preloads image assets for a given slide in the browser (no-op on SSR). */
export function preloadWrapSlideAssets(slide: WrapSlide | undefined): void {
  preloadImages(getSlideAssetUrls(slide));
}

/** Preloads the uploaded photos and video cover of the whole Wrap. */
export function preloadEarlyWrapAssets(slides: ReadonlyArray<WrapSlide>): void {
  preloadImages(getEarlyWrapAssetUrls(slides));
}
