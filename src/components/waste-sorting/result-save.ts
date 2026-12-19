import type { ApiError } from "@/lib/api/request";

/**
 * "failed" can be tried again. "refused" cannot: the server will never accept
 * this result, so the camper may go on with the next play.
 */
export type SaveStatus = "saving" | "saved" | "failed" | "refused";

const REFUSED_CODES: ReadonlyArray<ApiError["code"]> = [
  "VALIDATION_ERROR",
  "ATTEMPT_NOT_FOUND",
  "RESULT_CONFLICT",
  "WASTE_SORTING_CLOSED",
];

export function getFailedSaveStatus({
  code,
}: Pick<ApiError, "code">): SaveStatus {
  return REFUSED_CODES.includes(code) ? "refused" : "failed";
}

export type ResultMessageInput = {
  saveStatus: SaveStatus;
  /** The server already has another score for this round. */
  hasConflict: boolean;
  playsLeft: number;
  isClosed: boolean;
};

/** The line under the score. The state of the score comes before the plays. */
export function getResultMessage({
  saveStatus,
  hasConflict,
  playsLeft,
  isClosed,
}: ResultMessageInput): string | null {
  if (saveStatus === "saving") return "กำลังบันทึกคะแนน…";
  if (hasConflict) return "รอบนี้มีคะแนนบันทึกไว้แล้ว";
  if (saveStatus !== "saved") return "บันทึกคะแนนไม่สำเร็จ";
  if (isClosed) return "เกมปิดแล้ว ขอบคุณที่มาเล่นด้วยกันนะ";
  if (playsLeft === 0) return "วันนี้เล่นครบแล้ว พรุ่งนี้มาเล่นใหม่ได้นะ";
  return null;
}
