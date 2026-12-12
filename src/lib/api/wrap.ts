import { isWrapMock, mockWrapApi } from "@/mocks/wrap/mock";
import {
  WrapApiError,
  isKnownWrapSlide,
  type AdminGenerateWrapRequest,
  type AdminGenerateWrapResponse,
  type AdminHouseWrapDetail,
  type AdminListWrapResponse,
  type AdminManualWrapInputs,
  type AdminUpdateSnapshotRequest,
  type AdminWrapSettings,
  type MyWrapResponse,
  type WrapErrorCode,
  type WrapSlide,
  type WrapSnapshot,
} from "@/types/wrap";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

const WRAP_ERROR_CODES: ReadonlyArray<WrapErrorCode> = [
  "UNAUTHORIZED",
  "FORBIDDEN",
  "SESSION_EXPIRED",
  "NOT_FOUND",
  "VALIDATION_ERROR",
  "CONFLICT",
  "INTERNAL_ERROR",
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
];

function toWrapErrorCode(value: unknown): WrapErrorCode {
  if (
    typeof value === "string" &&
    (WRAP_ERROR_CODES as ReadonlyArray<string>).includes(value)
  ) {
    return value as WrapErrorCode;
  }
  return "UNKNOWN_ERROR";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(init?.body !== undefined && {
          "Content-Type": "application/json",
        }),
        ...init?.headers,
      },
    });
  } catch {
    throw new WrapApiError("NETWORK_ERROR", null);
  }

  if (res.ok) {
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  const body: unknown = await res.json().catch(() => null);
  const err = (
    body as {
      error?: {
        code?: unknown;
        message?: string;
        details?: Record<string, unknown>;
      };
    }
  )?.error;

  throw new WrapApiError(
    toWrapErrorCode(err?.code),
    res.status,
    err?.message,
    err?.details,
  );
}

const realWrapApi = {
  getMyWrap(): Promise<MyWrapResponse> {
    return request<MyWrapResponse>("/api/wrap/me");
  },

  adminListWrap(): Promise<AdminListWrapResponse> {
    return request<AdminListWrapResponse>("/api/admin/wrap");
  },

  adminGetHouseWrap(houseId: string): Promise<AdminHouseWrapDetail> {
    return request<AdminHouseWrapDetail>(
      `/api/admin/wrap/${encodeURIComponent(houseId)}`,
    );
  },

  adminGenerateWrap(
    input: AdminGenerateWrapRequest = {},
  ): Promise<AdminGenerateWrapResponse> {
    return request<AdminGenerateWrapResponse>("/api/admin/wrap/generate", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  adminUpdateSnapshot(
    snapshotId: string,
    patch: AdminUpdateSnapshotRequest,
  ): Promise<WrapSnapshot> {
    return request<WrapSnapshot>(
      `/api/admin/wrap/snapshots/${encodeURIComponent(snapshotId)}`,
      {
        method: "PATCH",
        body: JSON.stringify(patch),
      },
    );
  },

  adminSaveManualInputs(
    houseId: string,
    inputs: AdminManualWrapInputs,
  ): Promise<AdminManualWrapInputs> {
    return request<AdminManualWrapInputs>(
      `/api/admin/wrap/manual/${encodeURIComponent(houseId)}`,
      {
        method: "PUT",
        body: JSON.stringify(inputs),
      },
    );
  },

  adminPublish(snapshotId: string): Promise<WrapSnapshot> {
    return request<WrapSnapshot>(
      `/api/admin/wrap/snapshots/${encodeURIComponent(snapshotId)}/publish`,
      { method: "POST" },
    );
  },

  adminUnpublish(snapshotId: string): Promise<WrapSnapshot> {
    return request<WrapSnapshot>(
      `/api/admin/wrap/snapshots/${encodeURIComponent(snapshotId)}/unpublish`,
      { method: "POST" },
    );
  },

  adminUpdateSettings(settings: AdminWrapSettings): Promise<AdminWrapSettings> {
    return request<AdminWrapSettings>("/api/admin/wrap/settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    });
  },
};

const activeApi: typeof realWrapApi = isWrapMock ? mockWrapApi : realWrapApi;

export const getMyWrap = () => activeApi.getMyWrap();
export const adminListWrap = () => activeApi.adminListWrap();
export const adminGetHouseWrap = (houseId: string) =>
  activeApi.adminGetHouseWrap(houseId);
export const adminGenerateWrap = (input?: AdminGenerateWrapRequest) =>
  activeApi.adminGenerateWrap(input);
export const adminUpdateSnapshot = (
  snapshotId: string,
  patch: AdminUpdateSnapshotRequest,
) => activeApi.adminUpdateSnapshot(snapshotId, patch);
export const adminSaveManualInputs = (
  houseId: string,
  inputs: AdminManualWrapInputs,
) => activeApi.adminSaveManualInputs(houseId, inputs);
export const adminPublish = (snapshotId: string) =>
  activeApi.adminPublish(snapshotId);
export const adminUnpublish = (snapshotId: string) =>
  activeApi.adminUnpublish(snapshotId);
export const adminUpdateSettings = (settings: AdminWrapSettings) =>
  activeApi.adminUpdateSettings(settings);

/** Extracts deduplicated image asset URLs referenced by a slide. */
export function getSlideAssetUrls(slide: WrapSlide | undefined): Array<string> {
  if (!slide || !isKnownWrapSlide(slide)) return [];

  const urls = new Set<string>();
  const add = (url: string | null | undefined) => {
    const trimmed = url?.trim();
    if (trimmed) urls.add(trimmed);
  };

  switch (slide.type) {
    case "intro":
      add(slide.coverImageUrl);
      break;
    case "highlight":
      add(slide.imageUrl);
      break;
    case "award":
      add(slide.badgeImageUrl);
      break;
    case "gallery":
      for (const img of slide.images) add(img.imageUrl);
      break;
    case "outro":
      add(slide.shareImageUrl);
      break;
    case "stats":
    case "top_contributors":
      break;
  }

  return Array.from(urls);
}

const preloadedUrls = new Set<string>();

/**
 * Best-effort preloader for the next slide's image assets in the browser.
 * Safe no-op during SSR; deduplicates URLs and never rejects.
 */
export function preloadWrapSlideAssets(slide: WrapSlide | undefined): void {
  if (typeof window === "undefined" || typeof Image === "undefined") return;
  for (const url of getSlideAssetUrls(slide)) {
    if (preloadedUrls.has(url)) continue;
    preloadedUrls.add(url);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
  }
}
