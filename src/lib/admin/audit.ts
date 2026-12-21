import { authDatabase } from "@/lib/auth/session";
import type { AdminUser } from "@/lib/auth/types";

const TABLE = "admin_audit_log";
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

const auditEntities = {
  "campers.update": "camper",
  "campers.deactivate": "camper",
  "campers.reactivate": "camper",
  "campers.reset_onboarding": "camper",
  "campers.import.preview": "camper_import_batch",
  "campers.import": "camper_import_batch",
  "houses.update": "house",
  "badges.update": "badge_booth",
  "badges.regenerate_qr": "badge_booth",
  "admins.create": "admin",
  "admins.update": "admin",
  // Written in SQL by admin_update_wordle_word() together with the edit.
  "wordle.words.update": "wordle_word",
  "wrap.generate": "wrap_snapshot",
  "wrap.edit": "wrap_snapshot",
  "wrap.publish": "wrap_snapshot",
  "wrap.unpublish": "wrap_snapshot",
  "wrap.settings": "wrap_settings",
} as const;

type AuditAction = keyof typeof auditEntities;
type AuditEntity = (typeof auditEntities)[AuditAction];
type AuditValue = string | number | boolean | null;
type AuditSnapshot = Record<string, unknown>;

const validAuditFields = {
  camper: {
    houseId: (value: unknown) =>
      value === null || (typeof value === "string" && UUID.test(value)),
    active: (value: unknown) => typeof value === "boolean",
    onboarded: (value: unknown) => typeof value === "boolean",
  },
  house: {
    color: (value: unknown) =>
      value === null ||
      (typeof value === "string" && /^#[a-f0-9]{6}$/i.test(value)),
  },
  // Not written through logAdminAction; listed so audit filters accept it.
  wordle_word: {},
  camper_import_batch: {
    status: (value: unknown) =>
      value === "previewed" || value === "committed" || value === "failed",
    created: isCount,
    updated: isCount,
    unchanged: isCount,
    invalid: isCount,
  },
  badge_booth: {
    name: (value: unknown) =>
      typeof value === "string" && value.length > 0 && value.length <= 120,
    abbreviation: (value: unknown) =>
      typeof value === "string" && value.length > 0 && value.length <= 32,
    badgeImage: (value: unknown) =>
      value === null || (typeof value === "string" && value.length <= 500),
    isActive: (value: unknown) => typeof value === "boolean",
    regenerated: (value: unknown) => typeof value === "boolean",
  },
  wrap_snapshot: {},
  wrap_settings: {},
  admin: {
    role: (value: unknown) => value === "staff" || value === "super_admin",
  },
} satisfies Record<AuditEntity, Record<string, (value: unknown) => boolean>>;

function isCount(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export async function logAdminAction(
  admin: AdminUser,
  event: {
    action: AuditAction;
    entityId: string;
    before?: AuditSnapshot;
    after?: AuditSnapshot;
  },
) {
  const entity = auditEntities[event.action];
  const before: Record<string, AuditValue> = {};
  const after: Record<string, AuditValue> = {};

  for (const [field, isAllowed] of Object.entries(validAuditFields[entity])) {
    const oldValue = event.before?.[field];
    const newValue = event.after?.[field];
    if (oldValue === newValue) continue;
    if (isAllowed(oldValue)) before[field] = oldValue as AuditValue;
    if (isAllowed(newValue)) after[field] = newValue as AuditValue;
  }

  const { error } = await authDatabase().from(TABLE).insert({
    admin_id: admin.id,
    action: event.action,
    entity_type: entity,
    entity_id: event.entityId,
    meta: { before, after },
  });
  if (error) throw new Error("Could not write admin audit log");
}

type AuditCursor = { createdAt: string; id: string };

function isTimestamp(value: string) {
  return TIMESTAMP.test(value) && Number.isFinite(Date.parse(value));
}

function readCursor(value: string): AuditCursor | null {
  if (!/^[A-Za-z0-9_-]{1,180}$/.test(value)) return null;
  const [createdAt, id, extra] = Buffer.from(value, "base64url")
    .toString("utf8")
    .split("|");
  if (!createdAt || !id || extra !== undefined) return null;
  return isTimestamp(createdAt) && UUID.test(id) ? { createdAt, id } : null;
}

export function parseAuditQuery(params: URLSearchParams) {
  const adminId = params.get("adminId");
  const action = params.get("action");
  const entityType = params.get("entityType");
  const entityId = params.get("entityId");
  const from = params.get("from");
  const to = params.get("to");
  const rawLimit = params.get("limit") ?? "25";
  const rawCursor = params.get("cursor");
  const cursor = rawCursor === null ? null : readCursor(rawCursor);

  if (
    (adminId !== null && !UUID.test(adminId)) ||
    (action !== null && !Object.hasOwn(auditEntities, action)) ||
    (entityType !== null && !Object.hasOwn(validAuditFields, entityType)) ||
    (entityId !== null && !UUID.test(entityId)) ||
    (from !== null && !isTimestamp(from)) ||
    (to !== null && !isTimestamp(to)) ||
    (from !== null && to !== null && Date.parse(from) > Date.parse(to)) ||
    !/^(?:[1-9][0-9]?|100)$/.test(rawLimit) ||
    (rawCursor !== null && cursor === null)
  ) {
    return null;
  }

  return {
    adminId,
    action,
    entityType,
    entityId,
    from,
    to,
    limit: Number(rawLimit),
    cursor,
  };
}

type AuditRow = {
  id: string;
  admin_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  meta: unknown;
  created_at: string;
};

export async function listAdminAuditEntries(
  requesterId: string,
  filters: NonNullable<ReturnType<typeof parseAuditQuery>>,
) {
  const { data, error } = await authDatabase().rpc("admin_list_audit", {
    p_requester: requesterId,
    p_admin_id: filters.adminId,
    p_action: filters.action,
    p_entity_type: filters.entityType,
    p_entity_id: filters.entityId,
    p_from: filters.from,
    p_to: filters.to,
    p_after_created_at: filters.cursor?.createdAt ?? null,
    p_after_id: filters.cursor?.id ?? null,
    p_limit: filters.limit + 1,
  });
  if (error?.code === "42501") return { ok: false } as const;
  if (error) throw new Error("Could not read admin audit log");

  const rows = data as Array<AuditRow>;
  const page = rows.slice(0, filters.limit);
  const last = page.at(-1);
  return {
    ok: true,
    page: {
      items: page.map((row) => ({
        id: row.id,
        adminId: row.admin_id,
        action: row.action,
        entityType: row.entity_type,
        entityId: row.entity_id,
        meta: row.meta,
        createdAt: row.created_at,
      })),
      nextCursor:
        last && rows.length > filters.limit
          ? Buffer.from(`${last.created_at}|${last.id}`).toString("base64url")
          : null,
    },
  } as const;
}
