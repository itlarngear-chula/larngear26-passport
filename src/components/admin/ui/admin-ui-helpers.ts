export type AdminToastVariant = "success" | "error" | "warning" | "info";

export interface AdminToastAction {
  label: string;
  onClick: () => void;
}

export interface AdminToastInput {
  type: AdminToastVariant;
  title: string;
  description?: string;
  /** Duration in ms. `0` means sticky until manually dismissed. */
  durationMs?: number;
  action?: AdminToastAction;
}

export interface LegacyAdminNotice {
  type: AdminToastVariant;
  message: string;
}

export const DEFAULT_TOAST_DURATION_MS: Readonly<
  Record<AdminToastVariant, number>
> = {
  success: 5000,
  warning: 6000,
  info: 5000,
  // Errors persist until explicitly dismissed (matches UXUI-01)
  error: 0,
};

export function resolveToastDurationMs(
  type: AdminToastVariant,
  override?: number,
): number {
  if (typeof override === "number" && Number.isFinite(override) && override >= 0) {
    return override;
  }
  return DEFAULT_TOAST_DURATION_MS[type];
}

export function toNotifyPayload(notice: LegacyAdminNotice): AdminToastInput {
  return {
    type: notice.type,
    title: notice.message,
  };
}

/**
 * Checks whether a user's typed confirmation input matches the required text.
 * Trims surrounding whitespace; optionally case-insensitive (defaults to exact match).
 */
export function isTypedConfirmationMatch(
  typed: string,
  requiredText: string | undefined,
  caseInsensitive = false,
): boolean {
  if (!requiredText) return true;
  const actual = typed.trim();
  const expected = requiredText.trim();
  if (caseInsensitive) {
    return actual.toLowerCase() === expected.toLowerCase();
  }
  return actual === expected;
}

export function validateDialogReason(
  reason: string,
  options: { required?: boolean; maxLength?: number } = {},
): string | null {
  const trimmed = reason.trim();
  const maxLength = options.maxLength ?? 500;
  if (options.required && !trimmed) {
    return "กรุณาระบุเหตุผลก่อนดำเนินการ";
  }
  if (Array.from(trimmed).length > maxLength) {
    return `เหตุผลต้องไม่เกิน ${maxLength} ตัวอักษร`;
  }
  return null;
}

/**
 * Computes compact page numbers with ellipsis markers ("ellipsis") for DataTable pagination.
 */
export function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
): Array<number | "ellipsis"> {
  if (totalPages <= 1) return [1];
  const safeCurrent = Math.min(Math.max(1, currentPage), totalPages);
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const pages: Array<number | "ellipsis"> = [1];
  if (safeCurrent > 3) {
    pages.push("ellipsis");
  }

  const start = Math.max(2, safeCurrent - 1);
  const end = Math.min(totalPages - 1, safeCurrent + 1);
  for (let p = start; p <= end; p += 1) {
    pages.push(p);
  }

  if (safeCurrent < totalPages - 2) {
    pages.push("ellipsis");
  }
  pages.push(totalPages);
  return pages;
}
