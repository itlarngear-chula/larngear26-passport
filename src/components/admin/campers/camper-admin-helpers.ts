import {
  translateImportRowError,
  type AdminCamper,
  type AdminImportRowError,
  type AdminUpdateCamperRequest,
} from "@/types/admin";

export const MAX_CSV_BYTES = 1024 * 1024; // 1 MiB
export const MAX_CSV_ROWS = 2000;

export interface CamperEditDraft {
  displayName: string;
  nickname: string;
  department: string;
  houseId: string;
}

export function camperToDraft(camper: AdminCamper): CamperEditDraft {
  return {
    displayName: camper.displayName ?? "",
    nickname: camper.nickname ?? "",
    department: camper.department ?? "",
    houseId: camper.houseId ?? "",
  };
}

function normalizeOptional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function countCamperDraftChanges(
  camper: AdminCamper,
  draft: CamperEditDraft,
  canReassignHouse: boolean,
): number {
  let count = 0;
  if (normalizeOptional(draft.displayName) !== (camper.displayName ?? null)) {
    count += 1;
  }
  if (normalizeOptional(draft.nickname) !== (camper.nickname ?? null)) {
    count += 1;
  }
  if (normalizeOptional(draft.department) !== (camper.department ?? null)) {
    count += 1;
  }
  if (
    canReassignHouse &&
    normalizeOptional(draft.houseId) !== (camper.houseId ?? null)
  ) {
    count += 1;
  }
  return count;
}

export function buildCamperPatchPayload(
  camper: AdminCamper,
  draft: CamperEditDraft,
  canReassignHouse: boolean,
): AdminUpdateCamperRequest {
  const payload: AdminUpdateCamperRequest = {};
  const nextDisplay = normalizeOptional(draft.displayName);
  const nextNickname = normalizeOptional(draft.nickname);
  const nextDept = normalizeOptional(draft.department);
  const nextHouse = normalizeOptional(draft.houseId);

  if (nextDisplay !== (camper.displayName ?? null)) {
    payload.displayName = nextDisplay;
  }
  if (nextNickname !== (camper.nickname ?? null)) {
    payload.nickname = nextNickname;
  }
  if (nextDept !== (camper.department ?? null)) {
    payload.department = nextDept;
  }
  if (canReassignHouse && nextHouse !== (camper.houseId ?? null)) {
    payload.houseId = nextHouse;
  }
  return payload;
}

export function validateCamperDraft(
  draft: CamperEditDraft,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (Array.from(draft.displayName.trim()).length > 100) {
    errors.displayName = "ชื่อที่แสดงต้องไม่เกิน 100 ตัวอักษร";
  }
  if (Array.from(draft.nickname.trim()).length > 100) {
    errors.nickname = "ชื่อเล่นต้องไม่เกิน 100 ตัวอักษร";
  }
  if (Array.from(draft.department.trim()).length > 100) {
    errors.department = "ภาควิชาต้องไม่เกิน 100 ตัวอักษร";
  }
  return errors;
}

export function validateCsvFileMeta(file: {
  name: string;
  size: number;
}): string | null {
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return "รองรับเฉพาะไฟล์นามสกุล .csv (UTF-8) เท่านั้น";
  }
  if (file.size <= 0) {
    return "ไฟล์ CSV ว่างเปล่า กรุณาเลือกไฟล์ที่มีข้อมูล";
  }
  if (file.size > MAX_CSV_BYTES) {
    return "ไฟล์มีขนาดเกิน 1 MB กรุณาแบ่งไฟล์แล้วลองใหม่";
  }
  return null;
}

export interface ParsedCsvClientMeta {
  headers: Array<string>;
  rowCount: number;
  hasLgId: boolean;
  exceedsRowLimit: boolean;
}

export function inspectCsvClientMeta(csvText: string): ParsedCsvClientMeta {
  const cleaned = csvText.replace(/^\uFEFF/, "");
  const lines = cleaned.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    return {
      headers: [],
      rowCount: 0,
      hasLgId: false,
      exceedsRowLimit: false,
    };
  }
  const headers = lines[0]
    .split(",")
    .map((h) => h.trim().replace(/^"|"$/g, "").toLowerCase());
  const rowCount = Math.max(0, lines.length - 1);
  return {
    headers,
    rowCount,
    hasLgId: headers.includes("lg_id"),
    exceedsRowLimit: rowCount > MAX_CSV_ROWS,
  };
}

/**
 * Escapes a CSV cell and neutralizes spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildImportErrorReportCsv(
  errors: ReadonlyArray<AdminImportRowError>,
): string {
  const header = ["แถว", "คอลัมน์", "ปัญหา", "ข้อความจากระบบ"];
  const rows = errors.map((err) => [
    err.row,
    err.field,
    translateImportRowError(err),
    err.message,
  ]);
  return `\uFEFF${[header, ...rows]
    .map((cols) => cols.map(escapeCsvCell).join(","))
    .join("\r\n")}`;
}

export function buildCampersExportCsv(
  campers: ReadonlyArray<AdminCamper>,
  houseNameById: ReadonlyMap<string, string>,
): string {
  const header = [
    "lg_id",
    "display_name",
    "first_name",
    "last_name",
    "nickname",
    "house",
    "onboarded",
    "status",
  ];
  const rows = campers.map((c) => [
    c.lgId,
    c.displayName ?? "",
    c.firstName ?? "",
    c.lastName ?? "",
    c.nickname ?? "",
    c.houseId ? (houseNameById.get(c.houseId) ?? c.houseId) : "",
    c.onboardingCompletedAt ? "completed" : "pending",
    c.deactivatedAt ? "deactivated" : "active",
  ]);
  return `\uFEFF${[header, ...rows]
    .map((cols) => cols.map(escapeCsvCell).join(","))
    .join("\r\n")}`;
}

export function formatAdminThaiDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Bangkok",
  }).format(date);
}
