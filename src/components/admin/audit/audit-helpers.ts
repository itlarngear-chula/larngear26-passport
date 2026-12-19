import { escapeCsvCell } from "@/components/admin/campers/camper-admin-helpers";
import type {
  AdminAuditAction,
  AdminAuditEntityType,
  AdminAuditEntry,
  AdminAuditValue,
} from "@/types/admin";

export const AUDIT_ACTION_LABELS: Readonly<Record<AdminAuditAction, string>> = {
  "campers.update": "แก้ไขผู้เข้าค่าย",
  "campers.deactivate": "ปิดบัญชีผู้เข้าค่าย",
  "campers.reactivate": "เปิดบัญชีคืน",
  "campers.reset_onboarding": "รีเซ็ต onboarding",
  "campers.import.preview": "ตรวจสอบไฟล์ CSV",
  "campers.import": "นำเข้า CSV",
  "houses.update": "แก้ไขบ้าน",
  "admins.create": "เพิ่มผู้ดูแลระบบ",
  "admins.update": "เปลี่ยนสิทธิ์ผู้ดูแล",
};

export const AUDIT_ENTITY_LABELS: Readonly<
  Record<AdminAuditEntityType, string>
> = {
  camper: "ผู้เข้าค่าย",
  house: "บ้าน",
  camper_import_batch: "ชุดนำเข้า CSV",
  admin: "ผู้ดูแลระบบ",
};

const FIELD_LABELS: Readonly<Record<string, string>> = {
  houseId: "บ้าน",
  active: "สถานะบัญชี",
  onboarded: "สถานะ Onboarding",
  color: "สีประจำบ้าน",
  status: "สถานะชุดนำเข้า",
  created: "เพิ่มใหม่",
  updated: "อัปเดต",
  unchanged: "ไม่เปลี่ยน",
  invalid: "มีปัญหา",
  role: "สิทธิ์ผู้ดูแล",
};

export interface AuditDiffItem {
  field: string;
  label: string;
  before: string;
  after: string;
}

export function formatAuditValue(
  field: string,
  value: AdminAuditValue | undefined,
  houseNameById?: ReadonlyMap<string, string>,
): string {
  if (value === undefined || value === null) return "-";
  if (field === "active") return value ? "ใช้งาน" : "ปิดบัญชี";
  if (field === "onboarded") return value ? "เสร็จแล้ว" : "ยังไม่เสร็จ";
  if (field === "houseId" && typeof value === "string") {
    return houseNameById?.get(value) ?? value;
  }
  return String(value);
}

export function extractAuditDiffs(
  entry: AdminAuditEntry,
  houseNameById?: ReadonlyMap<string, string>,
): Array<AuditDiffItem> {
  const before = entry.meta?.before ?? {};
  const after = entry.meta?.after ?? {};
  const keys = Array.from(
    new Set([...Object.keys(before), ...Object.keys(after)]),
  );

  return keys.map((field) => ({
    field,
    label: FIELD_LABELS[field] ?? field,
    before: formatAuditValue(field, before[field], houseNameById),
    after: formatAuditValue(field, after[field], houseNameById),
  }));
}

export function computeDateRangeFromPreset(
  preset: "7d" | "30d" | "all",
  now = new Date(),
): { from?: string; to?: string } {
  if (preset === "all") return {};
  const days = preset === "7d" ? 7 : 30;
  const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return {
    from: from.toISOString(),
    to: now.toISOString(),
  };
}

export function buildAuditExportCsv(
  entries: ReadonlyArray<AdminAuditEntry>,
): string {
  const header = [
    "created_at",
    "admin_id",
    "action",
    "entity_type",
    "entity_id",
    "changed_fields",
  ];
  const rows = entries.map((entry) => {
    const fields = extractAuditDiffs(entry)
      .map((d) => `${d.field}: ${d.before} -> ${d.after}`)
      .join("; ");
    return [
      entry.createdAt,
      entry.adminId,
      entry.action,
      entry.entityType,
      entry.entityId,
      fields,
    ];
  });
  return `\uFEFF${[header, ...rows]
    .map((cols) => cols.map(escapeCsvCell).join(","))
    .join("\r\n")}`;
}
