/**
 * Wire types for the LG Wrap feature (`[04]` IT-04-FE-01).
 *
 * Matches the "Larngear Wrap 26" story design: `cover`, `camp_intro`,
 * `badges`, `game_score`, `leaderboard`, `memories`, `house_messages`,
 * `staff_letter` and `closing`, plus the camper's own `my_passport`, which
 * the /wrap page adds in the browser.
 * Unknown slide types are represented by `UnknownWrapSlide` and safely
 * skipped by `filterRenderableSlides()` so newer backend slides never crash
 * older clients.
 */

export const KNOWN_WRAP_SLIDE_TYPES = [
  "cover",
  "camp_intro",
  "badges",
  "game_score",
  "leaderboard",
  "memories",
  "house_messages",
  "staff_letter",
  "closing",
] as const;

/**
 * Slides the camper's own client adds at view time. They are never stored in a
 * snapshot, and the Admin API rejects them (it accepts only
 * `KNOWN_WRAP_SLIDE_TYPES`).
 */
export const CAMPER_WRAP_SLIDE_TYPES = ["my_passport", "share_card"] as const;

export type KnownWrapSlideType =
  | (typeof KNOWN_WRAP_SLIDE_TYPES)[number]
  | (typeof CAMPER_WRAP_SLIDE_TYPES)[number];

interface WrapSlideBase {
  id: string;
  hidden?: boolean;
  /** Field keys manually overridden by an Admin in draft editing. */
  overriddenFields?: Array<string>;
}

/** Frame 1-1: Cover slide with swipe-up prompt. */
export interface WrapCoverSlide extends WrapSlideBase {
  type: "cover";
  title?: string;
  swipeHint?: string;
}

/** Frame 1-2: Camp duration and house intro with ribbon path. */
export interface WrapCampIntroSlide extends WrapSlideBase {
  type: "camp_intro";
  days: number;
  houseName: string;
  headline?: string;
  subline?: string;
}

/** Frame 2-1: Unlocked badges count (`null` hides the slide; `0` displays 0). */
export interface WrapBadgesSlide extends WrapSlideBase {
  type: "badges";
  count: number | null;
  headline?: string;
  subline?: string;
}

export interface WrapLeaderboardEntry {
  houseId: string;
  houseName: string;
  points: number;
  /** Marks the viewer's own house ("บ้านเรา"). */
  isMine?: boolean;
  /** houses.theme_key ("house-1".."house-8"), which picks the house picture. */
  themeKey?: string | null;
}

/** House game-score leaderboard (empty list hides the slide). Entries are ranked by points. */
export interface WrapLeaderboardSlide extends WrapSlideBase {
  type: "leaderboard";
  entries: Array<WrapLeaderboardEntry>;
  title?: string;
}

export interface WrapMemoryPhoto {
  /** Photo URL; a placeholder card is shown when empty. */
  imageUrl?: string | null;
  caption: string;
}

/** "ความทรงจำของบ้านเรา": up to 6 polaroid photos from staff; empty slots show placeholders. */
export interface WrapMemoriesSlide extends WrapSlideBase {
  type: "memories";
  photos: Array<WrapMemoryPhoto>;
  headline?: string;
  subline?: string;
}

/** Frame 3-1: House total game score (`null` hides the slide; `0` displays 0). */
export interface WrapGameScoreSlide extends WrapSlideBase {
  type: "game_score";
  points: number | null;
  headline?: string;
  subline?: string;
}

/** Frame 4-1: Messages/letters left on the house board (`null` hides; `0` displays 0). */
export interface WrapHouseMessagesSlide extends WrapSlideBase {
  type: "house_messages";
  count: number | null;
  label?: string;
  unit?: string;
}

/** Frames 5-1 & 5-2: Interactive staff envelope and thank-you letter. */
export interface WrapStaffLetterSlide extends WrapSlideBase {
  type: "staff_letter";
  teaser?: string;
  tapHint?: string;
  text: string;
  signoff: string;
  /** Video from the house staff. Until set, the slide shows a placeholder. */
  videoUrl?: string | null;
  /** Frame from the video, shown before it plays (iPhones load nothing until tapped). */
  posterUrl?: string | null;
}

/** Frame 6-1: Constellation closing slide with replay and home buttons. */
export interface WrapClosingSlide extends WrapSlideBase {
  type: "closing";
  title?: string;
  subtitle?: string;
  message?: string;
}

/** One stamp on the camper's own passport. */
export interface WrapPassportStamp {
  id: string;
  abbreviation: string;
  badgeImage: string | null;
  earned: boolean;
}

/**
 * The camper's own passport, shown after the house Badges slide. Built in the
 * browser from `GET /api/badges/me`; only the camper sees it.
 */
export interface WrapMyPassportSlide extends WrapSlideBase {
  type: "my_passport";
  earnedCount: number;
  totalCount: number;
  stamps: Array<WrapPassportStamp>;
}

/** The keepsake card designs a camper can save or share. */
export type WrapShareCardDesign = "stars" | "scrapbook" | "cards";

/**
 * Last slide: a keepsake card ("stars", "scrapbook" or "cards") that the
 * camper picks, then saves or shares as a picture. Built in the browser from
 * the other slides; a stat is `null` when its slide is hidden or has no data.
 */
export interface WrapShareCardSlide extends WrapSlideBase {
  type: "share_card";
  houseName: string;
  /** houses.theme_key ("house-1".."house-8"), which picks the house picture. */
  houseThemeKey: string | null;
  days: number | null;
  badges: number | null;
  passportEarned: number | null;
  passportTotal: number | null;
  letters: number | null;
  gamePoints: number | null;
  rank: number | null;
  rankTotal: number | null;
  rankPoints: number | null;
  /** Every uploaded memory photo; the cards show a random few of them. */
  photoUrls: Array<string>;
}

export type KnownWrapSlide =
  | WrapCoverSlide
  | WrapCampIntroSlide
  | WrapBadgesSlide
  | WrapGameScoreSlide
  | WrapLeaderboardSlide
  | WrapMemoriesSlide
  | WrapHouseMessagesSlide
  | WrapStaffLetterSlide
  | WrapClosingSlide
  | WrapMyPassportSlide
  | WrapShareCardSlide;

/** Fallback shape for slide types not yet supported by this client version. */
export interface UnknownWrapSlide extends WrapSlideBase {
  type: string;
  [key: string]: unknown;
}

export type WrapSlide = KnownWrapSlide | UnknownWrapSlide;

export interface HouseTheme {
  /** Theme key (e.g. "basil", "baboon", "house-3".."house-8", or "default"). */
  key: string;
  /** Display name of the house. */
  houseName: string;
  /** Shared dark navy background (#081738). */
  background: string;
  /** Shared elevated card surface. */
  surface: string;
  /** Shared cream foreground text (#FEFFED). */
  text: string;
  /** Primary per-house accent (e.g. pink for Basil, mint for Baboon). */
  accentPrimary: string;
  /** Secondary per-house accent (e.g. lavender). */
  accentSecondary: string;
  /** Gradient start color for cover arc, ribbons, and badges. */
  gradientFrom: string;
  /** Gradient end color. */
  gradientTo: string;
}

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
  themeKey: string | null;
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
}

/** `GET /api/admin/wrap` response */
export interface AdminListWrapResponse {
  settings: AdminWrapSettings;
  houses: Array<AdminWrapHouseSummary>;
}

/** Wrap numbers read from the database for one house. */
export interface WrapNumbers {
  /** Camp length; `null` when the camp dates are not set. */
  days: number | null;
  /** Badge scans by the house; `null` when they cannot be read. */
  badges: number | null;
  /** Total Gear the house earned, the same as on the leaderboard slide. */
  points: number;
  /** Letters on the camp's Christmas tree, the same for every house. */
  messages: number;
  leaderboard: Array<WrapLeaderboardEntry>;
}

/** `GET /api/admin/wrap/:houseId` response */
export interface AdminHouseWrapDetail {
  house: WrapHouseSummary;
  draft: WrapSnapshot | null;
  published: WrapSnapshot | null;
  /** Latest numbers campers see, or `null` when they cannot be read. */
  numbers: WrapNumbers | null;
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
  | "PAYLOAD_TOO_LARGE"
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
  PAYLOAD_TOO_LARGE: "That file is too large.",
  INTERNAL_ERROR: "Something went wrong while loading Wrap. Please try again.",
  NETWORK_ERROR: "Can't reach the server. Check your connection.",
  UNKNOWN_ERROR: "Something went wrong. Please try again.",
};

export function getWrapErrorMessage(error: unknown): string {
  if (error instanceof WrapApiError) return WRAP_ERROR_MESSAGES[error.code];
  return WRAP_ERROR_MESSAGES.UNKNOWN_ERROR;
}

export function isKnownWrapSlide(slide: WrapSlide): slide is KnownWrapSlide {
  return (
    (KNOWN_WRAP_SLIDE_TYPES as ReadonlyArray<string>).includes(slide.type) ||
    (CAMPER_WRAP_SLIDE_TYPES as ReadonlyArray<string>).includes(slide.type)
  );
}

/**
 * Returns `true` when a stat slide has a `null` value (or a leaderboard slide has
 * no items) and must be skipped per UXUI-01 rules (`0` is valid and shown as `0`).
 */
export function isNullStatSlide(slide: KnownWrapSlide): boolean {
  if (slide.type === "badges") return slide.count === null;
  if (slide.type === "game_score") return slide.points === null;
  if (slide.type === "house_messages") return slide.count === null;
  if (slide.type === "leaderboard") return !slide.entries?.length;
  return false;
}

/**
 * Returns visible slides whose `type` is supported by this client and whose
 * required stat value is not `null`. Hidden slides, null-stat slides, and
 * unrecognized future slide types are safely skipped.
 */
export function filterRenderableSlides(
  slides: ReadonlyArray<WrapSlide>,
): Array<KnownWrapSlide> {
  const result: Array<KnownWrapSlide> = [];
  for (const slide of slides) {
    if (slide.hidden) continue;
    if (!isKnownWrapSlide(slide)) continue;
    if (isNullStatSlide(slide)) continue;
    result.push(slide);
  }
  return result;
}
