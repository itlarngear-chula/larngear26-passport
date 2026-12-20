import type { ApiError } from "@/lib/api/request";
import type { SubmitResultRequest } from "@/types/waste-sorting";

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

/**
 * The score of a finished round, kept on the device until the server has
 * answered. Without this, a reload or an expired session would lose it. One
 * per camper, so another camper on the same device never sends it.
 */
const getStorageKey = (camperId: string) =>
  `lg26:waste-sorting-unsaved:${camperId}`;

export function keepUnsavedResult(
  camperId: string,
  result: SubmitResultRequest,
) {
  try {
    localStorage.setItem(getStorageKey(camperId), JSON.stringify(result));
  } catch {
    // Storage is blocked (e.g. private mode): the score is only on the screen.
  }
}

export function forgetUnsavedResult(camperId: string) {
  try {
    localStorage.removeItem(getStorageKey(camperId));
  } catch {
    // Nothing was kept either.
  }
}

export function readUnsavedResult(
  camperId: string,
): SubmitResultRequest | null {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(getStorageKey(camperId)) ?? "null",
    );
    return isResult(value) ? value : null;
  } catch {
    return null;
  }
}

function isResult(value: unknown): value is SubmitResultRequest {
  if (typeof value !== "object" || value === null) return false;
  const { attemptId, finalScore } = value as Partial<SubmitResultRequest>;
  return typeof attemptId === "string" && typeof finalScore === "number";
}

export type ResultMessageInput = {
  saveStatus: SaveStatus;
  /** The server already has another score for this round. */
  hasConflict: boolean;
  plays: {
    left: number;
    isClosed: boolean;
    /** Still loading, or failed to load, after opening on an unsaved score. */
    isPending: boolean;
    isError: boolean;
  };
};

/** The line under the score. The state of the score comes before the plays. */
export function getResultMessage({
  saveStatus,
  hasConflict,
  plays,
}: ResultMessageInput): string | null {
  if (saveStatus === "saving") return "กำลังบันทึกคะแนน…";
  if (hasConflict) return "รอบนี้มีคะแนนบันทึกไว้แล้ว";
  if (saveStatus !== "saved") return "บันทึกคะแนนไม่สำเร็จ";
  if (plays.isPending) return null;
  if (plays.isError) return "โหลดข้อมูลไม่สำเร็จ";
  if (plays.isClosed) return "เกมปิดแล้ว ขอบคุณที่มาเล่นด้วยกันนะ";
  if (plays.left === 0) return "วันนี้เล่นครบแล้ว พรุ่งนี้มาเล่นใหม่ได้นะ";
  return null;
}
