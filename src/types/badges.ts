/**
 * Wire types for Academic Badge Collection ([10] IT-10-FE-01 / IT-223).
 * Matches docs/api/badges.md (IT-10-BE-02 & IT-10-BE-03).
 */

export type BadgeScanMethod = "qr" | "manual";

export const KNOWN_BADGE_SCAN_STATUSES = [
  "success",
  "already_collected",
  "invalid",
  "inactive",
  "rate_limited",
  "no_house",
] as const;

export type KnownBadgeScanStatus = (typeof KNOWN_BADGE_SCAN_STATUSES)[number];

/** Includes "unknown" fallback so unrecognized server codes are handled safely. */
export type BadgeScanStatus = KnownBadgeScanStatus | "unknown";

export function isKnownBadgeScanStatus(
  value: unknown,
): value is KnownBadgeScanStatus {
  return (
    typeof value === "string" &&
    (KNOWN_BADGE_SCAN_STATUSES as ReadonlyArray<string>).includes(value)
  );
}

export interface CamperBadgeItem {
  id: string;
  number: number;
  name: string;
  abbreviation: string;
  badgeImage: string | null;
  isActive: boolean;
  earned: boolean;
  /** ISO-8601 timestamp when earned, or null if not yet earned. */
  earnedAt: string | null;
}

/** `GET /api/badges/me` response */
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

/** `POST /api/badges/scan` request */
export interface ScanBadgeRequest {
  code: string;
  method: BadgeScanMethod;
}

/** `POST /api/badges/scan` response */
export interface BadgeScanResponse {
  status: BadgeScanStatus;
  badge: ScannedBadgePayload | null;
  retryAfter?: number;
}

/** `GET /api/admin/badges/booths` item */
export interface AdminBadgeBoothItem {
  id: string;
  number: number;
  name: string;
  abbreviation: string;
  badgeImage: string | null;
  isActive: boolean;
  qrToken: string;
  manualCode: string;
  scanCount: number;
  updatedAt: string;
  updatedBy: string | null;
}

/** `GET /api/admin/badges/booths` response */
export interface AdminBadgeBoothListResponse {
  booths: Array<AdminBadgeBoothItem>;
}

/** `PUT /api/admin/badges/booths/:id` request */
export interface AdminUpdateBoothRequest {
  name?: string;
  abbreviation?: string;
  badgeImage?: string | null;
  isActive?: boolean;
}

/** `PUT /api/admin/badges/booths/:id` response */
export interface AdminUpdateBoothResponse {
  booth: AdminBadgeBoothItem;
}

/** `POST /api/admin/badges/booths/:id/qr` response */
export interface AdminRegenerateQrResponse {
  boothId: string;
  number: number;
  name: string;
  abbreviation: string;
  qrPayload: string;
  manualCode: string;
  updatedAt: string;
  updatedBy: string;
}

export interface AdminBoothSummaryItem {
  boothId: string;
  number: number;
  name: string;
  abbreviation: string;
  isActive: boolean;
  uniqueScans: number;
}

export interface AdminHouseBoothCount {
  boothId: string;
  number: number;
  uniqueScans: number;
}

export interface AdminHouseSummaryItem {
  houseId: string;
  houseName: string;
  color: string | null;
  totalUniqueScans: number;
  booths: Array<AdminHouseBoothCount>;
}

/** `GET /api/admin/badges/summary` response */
export interface AdminBadgeSummaryResponse {
  totalUniqueScans: number;
  booths: Array<AdminBoothSummaryItem>;
  houses: Array<AdminHouseSummaryItem>;
}

export type BadgeErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "SESSION_EXPIRED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR"
  | "UNKNOWN_ERROR";

export class BadgeApiError extends Error {
  readonly code: BadgeErrorCode;
  readonly status: number | null;
  readonly details?: Record<string, string>;
  readonly retryAfter?: number;

  constructor(
    code: BadgeErrorCode,
    status: number | null,
    message?: string,
    details?: Record<string, string>,
    retryAfter?: number,
  ) {
    super(message ?? code);
    this.name = "BadgeApiError";
    this.code = code;
    this.status = status;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}

const BADGE_ERROR_MESSAGES: Record<BadgeErrorCode, string> = {
  VALIDATION_ERROR: "กรุณาตรวจสอบข้อมูลที่กรอกใหม่อีกครั้ง",
  UNAUTHORIZED: "กรุณาเข้าสู่ระบบก่อนใช้งาน",
  FORBIDDEN: "คุณไม่มีสิทธิ์เข้าถึงหน้านี้",
  SESSION_EXPIRED: "เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบใหม่",
  NOT_FOUND: "ไม่พบข้อมูลบูธที่ต้องการ",
  CONFLICT: "ไม่สามารถดำเนินการได้ในขณะนี้",
  RATE_LIMITED: "ลองบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง",
  PAYLOAD_TOO_LARGE: "ข้อมูลที่ส่งมีขนาดใหญ่เกินไป",
  INTERNAL_ERROR: "ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง",
  NETWORK_ERROR: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ต",
  UNKNOWN_ERROR: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง",
};

const BADGE_SCAN_STATUS_MESSAGES: Record<BadgeScanStatus, string> = {
  success: "ปลดล็อก Badge สำเร็จ!",
  already_collected: "คุณเก็บ Badge ของบูธนี้ไปแล้ว",
  invalid: "รหัสหรือ QR Code ไม่ถูกต้อง หรือถูกเปลี่ยนใหม่แล้ว",
  inactive: "บูธนี้ยังไม่เปิดให้เก็บ Badge ในขณะนี้",
  rate_limited: "ลองกรอกรหัสผิดบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่",
  no_house: "บัญชีของคุณยังไม่ได้รับการจัดสรรบ้าน กรุณาติดต่อพี่สตาฟ",
  unknown: "ไม่สามารถตรวจสอบสถานะการสแกนได้ กรุณาลองใหม่อีกครั้ง",
};

export function getBadgeErrorMessage(error: unknown): string {
  if (error instanceof BadgeApiError) {
    return (
      BADGE_ERROR_MESSAGES[error.code] ?? BADGE_ERROR_MESSAGES.UNKNOWN_ERROR
    );
  }
  return BADGE_ERROR_MESSAGES.UNKNOWN_ERROR;
}

export function getBadgeScanStatusMessage(status: BadgeScanStatus): string {
  return (
    BADGE_SCAN_STATUS_MESSAGES[status] ?? BADGE_SCAN_STATUS_MESSAGES.unknown
  );
}
