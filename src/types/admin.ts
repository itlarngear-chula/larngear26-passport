import type { AdminRole } from "@/lib/auth/types";

/* -------------------------------------------------------------------------- */
/*  Campers                                                                   */
/* -------------------------------------------------------------------------- */

export interface AdminCamper {
  id: string;
  lgId: string;
  firstName: string | null;
  lastName: string | null;
  nickname: string | null;
  displayName: string | null;
  department: string | null;
  avatarKey: string | null;
  houseId: string | null;
  onboardingCompletedAt: string | null;
  deactivatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type AdminCamperSort =
  | "lg_id_asc"
  | "lg_id_desc"
  | "name_asc"
  | "name_desc";

export interface AdminListCampersParams {
  q?: string;
  houseId?: string;
  onboarded?: boolean;
  active?: boolean;
  sort?: AdminCamperSort;
  limit?: number;
  cursor?: string | null;
}

export interface AdminListCampersResponse {
  items: Array<AdminCamper>;
  nextCursor: string | null;
}

export interface AdminGetCamperResponse {
  camper: AdminCamper;
}

export interface AdminUpdateCamperRequest {
  displayName?: string | null;
  department?: string | null;
  avatarKey?: string | null;
  nickname?: string | null;
  houseId?: string | null;
}

export interface AdminDeactivateCamperRequest {
  reason: string;
}

/* -------------------------------------------------------------------------- */
/*  CSV Import                                                                */
/* -------------------------------------------------------------------------- */

export type AdminImportBatchStatus = "previewed" | "committed" | "failed";

export interface AdminImportRowError {
  row: number;
  field: string;
  message: string;
}

export interface AdminImportSummary {
  created: number;
  updated: number;
  unchanged: number;
  invalid: number;
  errors: Array<AdminImportRowError>;
  updateExisting: boolean;
}

export interface AdminImportPreviewOptions {
  fileName: string;
  updateExisting?: boolean;
}

export interface AdminImportPreviewResponse {
  batchId: string;
  status: AdminImportBatchStatus;
  summary: AdminImportSummary;
}

export interface AdminImportHouseRef {
  id: string | null;
  name: string | null;
}

export interface AdminImportReviewChange {
  row: number;
  action: "created" | "updated";
  lgId: string;
  camperId: string | null;
  before: {
    firstName: string | null;
    lastName: string | null;
    nickname: string | null;
    house: AdminImportHouseRef;
  } | null;
  after: {
    firstName: string | null;
    lastName: string | null;
    nickname: string | null;
    house: AdminImportHouseRef;
  };
}

export interface AdminImportBatchDetail {
  batchId: string;
  uploadedByAdminId: string;
  fileName: string;
  status: AdminImportBatchStatus;
  summary: AdminImportSummary;
  createdAt: string;
  committedAt: string | null;
  review?: {
    requiresNewPreview: boolean;
    changes: Array<AdminImportReviewChange>;
  };
}

export interface AdminImportCommitResponse {
  batchId: string;
  status: "committed";
  summary: AdminImportSummary;
}

/* -------------------------------------------------------------------------- */
/*  Houses                                                                    */
/* -------------------------------------------------------------------------- */

export interface AdminHouse {
  id: string;
  name: string;
  color: string | null;
  themeKey: string | null;
  description: string | null;
  motto: string | null;
  imageReference: string | null;
  memberCount: number;
  onboardingCompleted: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminHouseMember {
  id: string;
  lgId: string;
  firstName: string | null;
  lastName: string | null;
  nickname: string | null;
  displayName: string | null;
  department: string | null;
  avatarKey: string | null;
  onboardingCompletedAt: string | null;
  deactivatedAt: string | null;
}

export interface AdminListHousesResponse {
  items: Array<AdminHouse>;
}

export interface AdminGetHouseParams {
  limit?: number;
  cursor?: string | null;
}

export interface AdminGetHouseResponse {
  house: AdminHouse;
  members: {
    items: Array<AdminHouseMember>;
    nextCursor: string | null;
  };
}

export interface AdminUpdateHouseRequest {
  description?: string | null;
  motto?: string | null;
  imageReference?: string | null;
}

export interface AdminUpdateHouseResponse {
  house: AdminHouse;
}

/* -------------------------------------------------------------------------- */
/*  Dashboard Summary                                                         */
/* -------------------------------------------------------------------------- */

export type AdminWrapStatus =
  | "draft"
  | "published"
  | "archived"
  | "unavailable";

export interface AdminDashboardHouseSummary {
  id: string;
  name: string;
  memberCount: number;
  onboardingCompleted: number;
  wrapStatus: AdminWrapStatus;
}

export interface AdminDashboardSummary {
  campers: {
    total: number;
    active: number;
    deactivated: number;
    onboardingCompleted: number;
    unassigned: number;
  };
  houses: Array<AdminDashboardHouseSummary>;
  messagesLast24Hours: number;
  lettersAwaitingReview: number;
  publishedFaqCount: number;
  sources: {
    messages: boolean;
    letters: boolean;
    wrap: boolean;
    faq: boolean;
  };
  generatedAt: string;
}

/* -------------------------------------------------------------------------- */
/*  Audit Log                                                                 */
/* -------------------------------------------------------------------------- */

export type AdminAuditAction =
  | "campers.update"
  | "campers.deactivate"
  | "campers.reactivate"
  | "campers.reset_onboarding"
  | "campers.import.preview"
  | "campers.import"
  | "houses.update"
  | "admins.create"
  | "admins.update";

export type AdminAuditEntityType =
  | "camper"
  | "house"
  | "camper_import_batch"
  | "admin";

export type AdminAuditValue = string | number | boolean | null;

export interface AdminAuditEntry {
  id: string;
  adminId: string;
  action: AdminAuditAction;
  entityType: AdminAuditEntityType;
  entityId: string;
  meta: {
    before?: Record<string, AdminAuditValue>;
    after?: Record<string, AdminAuditValue>;
  };
  createdAt: string;
}

export interface AdminListAuditParams {
  adminId?: string;
  action?: AdminAuditAction;
  entityType?: AdminAuditEntityType;
  entityId?: string;
  from?: string;
  to?: string;
  limit?: number;
  cursor?: string | null;
}

export interface AdminListAuditResponse {
  items: Array<AdminAuditEntry>;
  nextCursor: string | null;
}

/* -------------------------------------------------------------------------- */
/*  Admin Accounts Management                                                 */
/* -------------------------------------------------------------------------- */

export interface AdminAccountItem {
  id: string;
  studentId: string;
  role: AdminRole;
  createdAt: string;
  updatedAt: string;
}

export interface AdminListAdminsResponse {
  items: Array<AdminAccountItem>;
}

export interface AdminCreateAdminRequest {
  studentId: string;
  email: string;
  password: string;
  role: AdminRole;
}

export interface AdminAccountMutationResponse {
  admin: AdminAccountItem;
}

export interface AdminUpdateAdminRoleRequest {
  role: AdminRole;
}

/* -------------------------------------------------------------------------- */
/*  Mock Session Helper                                                       */
/* -------------------------------------------------------------------------- */

export interface AdminMockActor {
  id: string;
  name: string;
  email: string;
  adminRole: AdminRole;
}

/* -------------------------------------------------------------------------- */
/*  Errors & Validation Mapping                                               */
/* -------------------------------------------------------------------------- */

export type AdminErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_QUERY"
  | "UNAUTHORIZED"
  | "SESSION_EXPIRED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "IMPORT_PREVIEW_STALE"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR"
  | "UNKNOWN_ERROR";

export interface AdminValidationDetail {
  row?: number;
  field: string;
  message: string;
}

export class AdminApiError extends Error {
  readonly code: AdminErrorCode;
  readonly status: number;
  readonly details?: ReadonlyArray<AdminValidationDetail>;

  constructor(
    code: AdminErrorCode,
    status: number,
    message: string,
    details?: ReadonlyArray<AdminValidationDetail>,
  ) {
    super(message);
    this.name = "AdminApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export interface MappedAdminValidationErrors {
  fieldErrors: Record<string, string>;
  rowErrors: Array<AdminImportRowError>;
  formError: string | null;
}

const ERROR_MESSAGES_TH: Record<AdminErrorCode, string> = {
  VALIDATION_ERROR: "ข้อมูลบางช่องไม่ถูกต้อง กรุณาตรวจสอบและลองใหม่",
  INVALID_QUERY: "ตัวกรองหรือการค้นหาไม่ถูกต้อง กรุณาลองปรับใหม่อีกครั้ง",
  UNAUTHORIZED: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบผู้ดูแลใหม่อีกครั้ง",
  SESSION_EXPIRED: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบผู้ดูแลใหม่อีกครั้ง",
  FORBIDDEN: "บัญชีของคุณไม่มีสิทธิ์ทำรายการนี้ กรุณาติดต่อฝ่าย IT",
  NOT_FOUND: "ไม่พบข้อมูลที่ต้องการ อาจถูกลบหรือไม่มีอยู่ในระบบ",
  CONFLICT: "ข้อมูลมีการเปลี่ยนแปลงก่อนหน้า กรุณาโหลดใหม่แล้วลองอีกครั้ง",
  IMPORT_PREVIEW_STALE:
    "ข้อมูลในระบบมีการเปลี่ยนแปลงหลังการตรวจสอบ กรุณาอัปโหลดไฟล์ตรวจสอบใหม่อีกครั้ง",
  PAYLOAD_TOO_LARGE: "ไฟล์หรือข้อมูลมีขนาดใหญ่เกินกำหนด (สูงสุด 1 MB)",
  UNSUPPORTED_MEDIA_TYPE: "รองรับเฉพาะไฟล์ CSV (UTF-8) เท่านั้น",
  RATE_LIMITED: "ทำรายการถี่เกินไป กรุณารอสักครู่แล้วลองใหม่",
  INTERNAL_ERROR: "ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง (ข้อมูลเดิมไม่หาย)",
  NETWORK_ERROR:
    "เชื่อมต่อไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่ (ข้อมูลที่กรอกยังอยู่)",
  UNKNOWN_ERROR: "เกิดข้อผิดพลาดที่ไม่คาดคิด กรุณาลองใหม่อีกครั้ง",
};

export function getAdminErrorMessage(error: unknown): string {
  if (error instanceof AdminApiError) {
    return ERROR_MESSAGES_TH[error.code] ?? ERROR_MESSAGES_TH.UNKNOWN_ERROR;
  }
  return ERROR_MESSAGES_TH.UNKNOWN_ERROR;
}

/**
 * Translates common backend CSV import row validation messages into concise
 * Thai copy suitable for the Step 3 review table and downloadable error report.
 */
export function translateImportRowError(error: AdminImportRowError): string {
  const msg = error.message;
  const dupMatch = /Duplicate LG ID \(first seen on row (\d+)\)/i.exec(msg);
  if (dupMatch) {
    return `LG ID ซ้ำกับแถว ${dupMatch[1]}`;
  }
  if (/Column count does not match/i.test(msg)) {
    return "จำนวนคอลัมน์ไม่ตรงกับหัวตาราง";
  }
  if (/Expected 2[–-]32 letters/i.test(msg)) {
    return "รูปแบบ LG ID ไม่ถูกต้อง (ต้องเป็นตัวอักษร/ตัวเลข 2–32 ตัว)";
  }
  if (/House was not found/i.test(msg)) {
    return "ไม่พบชื่อหรือรหัสบ้านที่ระบุในระบบ";
  }
  if (/at most 100 characters/i.test(msg)) {
    return "ข้อความยาวเกิน 100 ตัวอักษร หรือมีอักขระต้องห้าม";
  }
  if (/case-only/i.test(msg)) {
    return "LG ID ตัวพิมพ์ใหญ่-เล็กไม่ตรงกับข้อมูลที่มีอยู่แล้ว";
  }
  return msg;
}

/**
 * Maps an `AdminApiError` (especially `VALIDATION_ERROR`) into form-friendly
 * per-field errors, row-level CSV import errors, and a top-level form message.
 */
export function mapAdminValidationErrors(
  error: unknown,
): MappedAdminValidationErrors {
  const fieldErrors: Record<string, string> = {};
  const rowErrors: Array<AdminImportRowError> = [];

  if (!(error instanceof AdminApiError)) {
    return {
      fieldErrors,
      rowErrors,
      formError: getAdminErrorMessage(error),
    };
  }

  if (error.details && error.details.length > 0) {
    for (const detail of error.details) {
      if (typeof detail.row === "number") {
        rowErrors.push({
          row: detail.row,
          field: detail.field,
          message: translateImportRowError({
            row: detail.row,
            field: detail.field,
            message: detail.message,
          }),
        });
      } else if (detail.field && !(detail.field in fieldErrors)) {
        fieldErrors[detail.field] = detail.message;
      }
    }
  }

  const hasSpecificErrors =
    Object.keys(fieldErrors).length > 0 || rowErrors.length > 0;

  return {
    fieldErrors,
    rowErrors,
    formError: hasSpecificErrors ? null : getAdminErrorMessage(error),
  };
}
