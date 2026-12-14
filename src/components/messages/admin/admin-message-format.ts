import { ApiError } from "@/lib/api/request";
import {
  ALL_HOUSES_TARGET,
  ANNOUNCEMENT_CONTENT_MAX_LENGTH,
  MESSAGE_CONTENT_MAX_LENGTH,
  type AdminMessage,
  type MessageTarget,
} from "@/types/message";

/**
 * Feedback after an admin action, for the dashboard's own toasts or banner.
 * AdminMessagePanel shows a sonner toast when no `onNotify` is given.
 */
export type AdminNotice = { type: "success" | "error"; message: string };

export const ALL_HOUSES_LABEL = "ทุกบ้าน";
export const SHARED_TREE_LABEL = "ต้นคริสต์มาสรวม";

/**
 * Where a message shows up. Camper decorations are on the one shared tree
 * (target null); announcements go to a house or to every house.
 */
export function targetLabel(
  message: Pick<AdminMessage, "target">,
  targets: ReadonlyArray<MessageTarget> | undefined,
): string {
  if (message.target === null) return SHARED_TREE_LABEL;
  if (message.target === ALL_HOUSES_TARGET) return ALL_HOUSES_LABEL;
  return targets?.find((t) => t.id === message.target)?.name ?? "บ้านอื่น";
}

/** The houses only, without the "all" target, in API order. */
export function houseTargets(
  targets: ReadonlyArray<MessageTarget> | undefined,
): Array<MessageTarget> {
  return (targets ?? []).filter((t) => t.id !== ALL_HOUSES_TARGET);
}

const TIME_FORMAT = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Bangkok",
});

/** e.g. "14 ธ.ค. 2569 13:05", in Thai time like the daily tree. */
export function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "-" : TIME_FORMAT.format(date);
}

/** Tree decorations keep the camper limit; announcements allow more. */
export function contentLimit(message: Pick<AdminMessage, "decoration">) {
  return message.decoration === null
    ? ANNOUNCEMENT_CONTENT_MAX_LENGTH
    : MESSAGE_CONTENT_MAX_LENGTH;
}

/**
 * Checks the text before it is sent, like the server: trimmed, not empty,
 * at most `max` UTF-16 units. Returns the error, or null when valid.
 */
export function validateAdminContent(
  content: string,
  max: number,
): string | null {
  const trimmed = content.trim();
  if (!trimmed) return "กรุณาพิมพ์ข้อความ";
  if (trimmed.length > max) return `ข้อความต้องไม่เกิน ${max} ตัวอักษร`;
  return null;
}

/** Text for a failed admin request. The form keeps what was typed. */
export function toAdminErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง";
  switch (error.code) {
    case "VALIDATION_ERROR":
      return "ข้อความไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง";
    case "NOT_FOUND":
      return "ไม่พบข้อความนี้ อาจถูกลบไปแล้ว";
    case "UNAUTHORIZED":
    case "SESSION_EXPIRED":
      return "เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง";
    case "FORBIDDEN":
      return "คุณไม่มีสิทธิ์จัดการข้อความ";
    case "NETWORK_ERROR":
      return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต";
    default:
      return "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง";
  }
}

/** 401/403: no admin session. Retrying will not help. */
export function isAccessError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === "UNAUTHORIZED" ||
      error.code === "SESSION_EXPIRED" ||
      error.code === "FORBIDDEN")
  );
}
