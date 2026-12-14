/**
 * Wire types for the LG Wrap feature (`[04]` IT-04-FE-01).
 *
 * Provisional until `docs/api/wrap.md` (BE-03 / BE-04) lands.
 * Unknown slide types are represented by `UnknownWrapSlide` and safely
 * skipped by `filterRenderableSlides()` so newer backend slides never crash
 * older clients.
 */

export const KNOWN_WRAP_SLIDE_TYPES = [
  "intro",
  "stats",
  "highlight",
  "top_contributors",
  "award",
  "gallery",
  "outro",
] as const;

export type KnownWrapSlideType = (typeof KNOWN_WRAP_SLIDE_TYPES)[number];

interface WrapSlideBase {
  id: string;
  hidden?: boolean;
  /** Field keys manually overridden by an Admin in draft editing. */
  overriddenFields?: Array<string>;
}

export interface WrapIntroSlide extends WrapSlideBase {
  type: "intro";
  title: string;
  subtitle: string | null;
  coverImageUrl: string | null;
}

export interface WrapStatMetric {
  key: string;
  label: string;
  value: number | string;
  unit?: string | null;
}

export interface WrapStatsSlide extends WrapSlideBase {
  type: "stats";
  title: string;
  metrics: Array<WrapStatMetric>;
}

export interface WrapHighlightSlide extends WrapSlideBase {
  type: "highlight";
  title: string;
  quote: string;
  authorLabel: string | null;
  imageUrl: string | null;
}

export interface WrapContributorItem {
  displayName: string;
  avatarKey: string | null;
  count: number;
  label?: string | null;
}

export interface WrapTopContributorsSlide extends WrapSlideBase {
  type: "top_contributors";
  title: string;
  items: Array<WrapContributorItem>;
}

export interface WrapAwardSlide extends WrapSlideBase {
  type: "award";
  awardTitle: string;
  recipientLabel: string;
  description: string | null;
  badgeImageUrl: string | null;
}

export interface WrapGalleryItem {
  imageUrl: string;
  caption: string | null;
}

export interface WrapGallerySlide extends WrapSlideBase {
  type: "gallery";
  title: string;
  images: Array<WrapGalleryItem>;
}

export interface WrapOutroSlide extends WrapSlideBase {
  type: "outro";
  title: string;
  message: string;
  shareImageUrl: string | null;
}

export type KnownWrapSlide =
  | WrapIntroSlide
  | WrapStatsSlide
  | WrapHighlightSlide
  | WrapTopContributorsSlide
  | WrapAwardSlide
  | WrapGallerySlide
  | WrapOutroSlide;

/** Fallback shape for slide types not yet supported by this client version. */
export interface UnknownWrapSlide extends WrapSlideBase {
  type: string;
  [key: string]: unknown;
}

export type WrapSlide = KnownWrapSlide | UnknownWrapSlide;

export type WrapSnapshotStatus = "draft" | "published" | "archived";

export interface WrapSnapshot {
  id: string;
  houseId: string;
  version: number;
  status: WrapSnapshotStatus;
  slides: Array<WrapSlide>;
  generatedAt: string;
  updatedAt: string;
  publishedAt: string | null;
  publishedBy: string | null;
}

export interface WrapHouseSummary {
  id: string;
  name: string;
  color: string | null;
}

export type WrapCamperStatus =
  "ready" | "not_open" | "not_published" | "no_house";

/** `GET /api/wrap/me` response */
export interface MyWrapResponse {
  status: WrapCamperStatus;
  isOpen: boolean;
  opensAt: string | null;
  house: WrapHouseSummary | null;
  snapshot: WrapSnapshot | null;
}

export interface AdminWrapSettings {
  isOpen: boolean;
  opensAt: string | null;
}

export interface AdminWrapHouseSummary {
  house: WrapHouseSummary;
  draftSnapshot: Pick<
    WrapSnapshot,
    "id" | "version" | "updatedAt" | "generatedAt"
  > | null;
  publishedSnapshot: Pick<
    WrapSnapshot,
    "id" | "version" | "publishedAt" | "publishedBy"
  > | null;
  hasManualInputs: boolean;
}

/** `GET /api/admin/wrap` response */
export interface AdminListWrapResponse {
  settings: AdminWrapSettings;
  houses: Array<AdminWrapHouseSummary>;
}

export interface AdminManualWrapInputs {
  highlightQuote?: string | null;
  highlightAuthor?: string | null;
  awardTitle?: string | null;
  awardRecipient?: string | null;
  awardDescription?: string | null;
  outroMessage?: string | null;
  galleryImages?: Array<WrapGalleryItem>;
}

/** `GET /api/admin/wrap/:houseId` response */
export interface AdminHouseWrapDetail {
  house: WrapHouseSummary;
  draft: WrapSnapshot | null;
  published: WrapSnapshot | null;
  manualInputs: AdminManualWrapInputs;
}

export interface AdminGenerateWrapRequest {
  /** Omit or pass `"all"` to generate drafts for all 8 houses. */
  houseId?: string | "all";
}

export interface AdminGenerateWrapResponse {
  snapshots: Array<WrapSnapshot>;
}

export interface AdminUpdateSnapshotRequest {
  slides: Array<WrapSlide>;
}

export type WrapErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "SESSION_EXPIRED"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR"
  | "UNKNOWN_ERROR";

export class WrapApiError extends Error {
  readonly code: WrapErrorCode;
  readonly status: number | null;
  readonly details?: Record<string, unknown>;

  constructor(
    code: WrapErrorCode,
    status: number | null,
    message?: string,
    details?: Record<string, unknown>,
  ) {
    super(message ?? code);
    this.name = "WrapApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const WRAP_ERROR_MESSAGES: Record<WrapErrorCode, string> = {
  UNAUTHORIZED: "Please sign in to view your LG Wrap.",
  FORBIDDEN: "You do not have permission to access this Wrap.",
  SESSION_EXPIRED: "Your session has expired. Please sign in again.",
  NOT_FOUND: "Wrap data could not be found.",
  VALIDATION_ERROR: "Please check the Wrap data you entered.",
  CONFLICT: "This Wrap cannot be edited in its current state.",
  INTERNAL_ERROR: "Something went wrong while loading Wrap. Please try again.",
  NETWORK_ERROR: "Can't reach the server. Check your connection.",
  UNKNOWN_ERROR: "Something went wrong. Please try again.",
};

export function getWrapErrorMessage(error: unknown): string {
  if (error instanceof WrapApiError) return WRAP_ERROR_MESSAGES[error.code];
  return WRAP_ERROR_MESSAGES.UNKNOWN_ERROR;
}

export function isKnownWrapSlide(slide: WrapSlide): slide is KnownWrapSlide {
  return (KNOWN_WRAP_SLIDE_TYPES as ReadonlyArray<string>).includes(slide.type);
}

/**
 * Returns visible slides whose `type` is supported by this client.
 * Hidden slides and unrecognized future slide types are safely skipped.
 */
export function filterRenderableSlides(
  slides: ReadonlyArray<WrapSlide>,
): Array<KnownWrapSlide> {
  const result: Array<KnownWrapSlide> = [];
  for (const slide of slides) {
    if (slide.hidden) continue;
    if (isKnownWrapSlide(slide)) {
      result.push(slide);
    }
  }
  return result;
}
