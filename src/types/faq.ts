/**
 * Wire types and error helpers for the FAQ feature (`[06]` IT-06-FE-01).
 *
 * Aligned with `docs/api/faq.md` (IT-06-BE-02 Camper FAQ & IT-06-BE-03 Admin FAQ).
 */

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  updatedAt: string;
}

export interface FaqCategoryGroup {
  id: string;
  name: string;
  sortOrder: number;
  faqs: Array<FaqItem>;
}

/** `GET /api/faq` response */
export interface CamperFaqResponse {
  categories: Array<FaqCategoryGroup>;
  updatedAt: string | null;
}

export interface AdminFaqCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface AdminFaqItem {
  id: string;
  categoryId: string;
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
  deletedAt: string | null;
  deletedBy: string | null;
}

export type AdminFaqStatusFilter = "published" | "hidden";

export interface AdminFaqListQuery {
  category?: string;
  status?: AdminFaqStatusFilter;
  keyword?: string;
  includeDeleted?: boolean;
  limit?: number;
  cursor?: string | null;
}

/** `GET /api/admin/faq` response */
export interface AdminFaqListResponse {
  items: Array<AdminFaqItem>;
  nextCursor: string | null;
}

export interface AdminCreateCategoryRequest {
  name: string;
}

export interface AdminUpdateCategoryRequest {
  name: string;
}

export interface AdminCreateFaqRequest {
  categoryId: string;
  question: string;
  answer: string;
  isPublished?: boolean;
}

export interface AdminUpdateFaqRequest {
  categoryId?: string;
  question?: string;
  answer?: string;
  isPublished?: boolean;
}

export interface AdminRestoreFaqRequest {
  categoryId?: string;
}

export type AdminReorderRequest =
  | {
      target: "categories";
      ids: Array<string>;
    }
  | {
      target: "faqs";
      categoryId: string;
      ids: Array<string>;
    };

export type FaqErrorCode =
  | "VALIDATION_ERROR"
  | "CATEGORY_NOT_EMPTY"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "SESSION_EXPIRED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "INTERNAL_ERROR"
  | "NETWORK_ERROR"
  | "UNKNOWN_ERROR";

export class FaqApiError extends Error {
  readonly code: FaqErrorCode;
  readonly status: number | null;
  readonly details?: Record<string, string>;

  constructor(
    code: FaqErrorCode,
    status: number | null,
    message?: string,
    details?: Record<string, string>,
  ) {
    super(message ?? code);
    this.name = "FaqApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const FAQ_ERROR_MESSAGES: Readonly<Record<FaqErrorCode, string>> = {
  VALIDATION_ERROR: "กรุณาตรวจสอบข้อมูลที่กรอกใหม่อีกครั้ง",
  CATEGORY_NOT_EMPTY:
    "ไม่สามารถลบหมวดหมู่นี้ได้ เนื่องจากยังมีคำถามอยู่ในหมวดหมู่ กรุณาย้ายหรือลบคำถามก่อน",
  UNAUTHORIZED: "กรุณาเข้าสู่ระบบเพื่อดูคำถามที่พบบ่อย",
  FORBIDDEN: "คุณไม่มีสิทธิ์เข้าถึงส่วนจัดการคำถามที่พบบ่อย",
  SESSION_EXPIRED: "เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบใหม่อีกครั้ง",
  NOT_FOUND: "ไม่พบคำถามหรือหมวดหมู่ที่ต้องการ",
  CONFLICT: "ข้อมูลมีการเปลี่ยนแปลง กรุณารีเฟรชแล้วลองใหม่อีกครั้ง",
  PAYLOAD_TOO_LARGE: "ข้อมูลมีขนาดใหญ่เกินกำหนด กรุณาลดความยาวข้อความ",
  INTERNAL_ERROR: "เกิดข้อผิดพลาดในการโหลดคำถามที่พบบ่อย กรุณาลองใหม่อีกครั้ง",
  NETWORK_ERROR: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ต",
  UNKNOWN_ERROR: "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ กรุณาลองใหม่อีกครั้ง",
};

export function getFaqErrorMessage(error: unknown): string {
  if (error instanceof FaqApiError) {
    return FAQ_ERROR_MESSAGES[error.code] ?? FAQ_ERROR_MESSAGES.UNKNOWN_ERROR;
  }
  return FAQ_ERROR_MESSAGES.UNKNOWN_ERROR;
}

/**
 * Extracts form-friendly field errors from `VALIDATION_ERROR` or maps
 * `CATEGORY_NOT_EMPTY` to a clean banner/field message.
 */
export function getFaqFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof FaqApiError)) return {};
  if (error.code === "VALIDATION_ERROR" && error.details) {
    return { ...error.details };
  }
  if (error.code === "CATEGORY_NOT_EMPTY") {
    return { categoryId: FAQ_ERROR_MESSAGES.CATEGORY_NOT_EMPTY };
  }
  return {};
}
