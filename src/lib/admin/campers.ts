import { type NextRequest, NextResponse } from "next/server";

import {
  ADMIN_PERMISSIONS,
  type AdminPermission,
} from "@/config/admin-permissions";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import type { AdminUser } from "@/lib/auth/types";

export const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const CAMPER_COLUMNS =
  "id,lg_id,first_name,last_name,nickname,display_name,department,avatar_key,house_id,onboarding_completed_at,deactivated_at,created_at,updated_at";

type CamperRow = {
  id: string;
  lg_id: string;
  first_name: string | null;
  last_name: string | null;
  nickname: string | null;
  display_name: string | null;
  department: string | null;
  avatar_key: string | null;
  house_id: string | null;
  onboarding_completed_at: string | null;
  deactivated_at: string | null;
  created_at: string;
  updated_at: string;
};

function camperResponse(row: CamperRow) {
  return {
    id: row.id,
    lgId: row.lg_id,
    firstName: row.first_name,
    lastName: row.last_name,
    nickname: row.nickname,
    displayName: row.display_name,
    department: row.department,
    avatarKey: row.avatar_key,
    houseId: row.house_id,
    onboardingCompletedAt: row.onboarding_completed_at,
    deactivatedAt: row.deactivated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function adminJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: AUTH_NO_STORE });
}

type ValidationDetail = { row?: number; field: string; message: string };

export class CamperApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ReadonlyArray<ValidationDetail>;

  constructor(
    status: number,
    code: string,
    details?: ReadonlyArray<ValidationDetail>,
  ) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function invalidField(field: string, message: string): never {
  throw new CamperApiError(400, "VALIDATION_ERROR", [{ field, message }]);
}

export function requireUuid(value: string, field = "id") {
  if (!UUID.test(value)) invalidField(field, "Expected a UUID.");
  return value;
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export async function readAdminBody(request: Request, maxBytes: number) {
  const reader = request.body?.getReader();
  if (!reader) return "";

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => {});
        throw new CamperApiError(413, "PAYLOAD_TOO_LARGE");
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch (error) {
    if (error instanceof CamperApiError) throw error;
    invalidField("body", "Expected a UTF-8 request body.");
  } finally {
    reader.releaseLock();
  }
}

export async function readAdminJson(request: Request) {
  const text = await readAdminBody(request, 4096);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    invalidField("body", "Expected a JSON object.");
  }
  if (!isObject(body)) invalidField("body", "Expected a JSON object.");
  return body;
}

export async function camperRequest(
  request: NextRequest,
  permission: AdminPermission,
  handler: (admin: AdminUser) => Promise<NextResponse>,
) {
  const auth = await requireAdminPermission(request, permission);
  if (!auth.ok) return auth.response;
  if (request.method !== "GET") {
    const origin = requireSameOrigin(request);
    if (!origin.ok) return origin.response;
  }

  try {
    return await handler(auth.user);
  } catch (error) {
    if (error instanceof CamperApiError) {
      return adminJson(
        { error: { code: error.code, details: error.details } },
        error.status,
      );
    }
    console.error("Admin camper request failed");
    return authError("INTERNAL_ERROR", 500).response;
  }
}

const editableFields = {
  displayName: { column: "display_name", maxLength: 50 },
  department: { column: "department", maxLength: 100 },
  avatarKey: { column: "avatar_key", maxLength: 128 },
  nickname: { column: "nickname", maxLength: 100 },
} as const;

export function parseCamperPatch(
  body: Record<string, unknown>,
  admin: AdminUser,
) {
  const changes: Record<string, string | null> = {};
  if (Object.keys(body).length === 0)
    invalidField("body", "Provide at least one editable field.");

  for (const [field, value] of Object.entries(body)) {
    if (field === "houseId") {
      if (!ADMIN_PERMISSIONS[admin.adminRole].includes("campers.reassign"))
        throw new CamperApiError(403, "FORBIDDEN");
      if (value !== null && (typeof value !== "string" || !UUID.test(value))) {
        invalidField(field, "Expected a house UUID or null.");
      }
      changes.house_id = value;
      continue;
    }
    if (!Object.hasOwn(editableFields, field))
      invalidField(field, "This field cannot be edited.");
    const { column, maxLength } =
      editableFields[field as keyof typeof editableFields];
    if (value === null) {
      changes[column] = null;
      continue;
    }
    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.includes("\0") ||
      Array.from(value.trim()).length > maxLength
    ) {
      invalidField(
        field,
        `Expected non-empty text of at most ${maxLength} characters or null.`,
      );
    }
    changes[column] = value.trim();
  }
  return changes;
}

const sorts = ["lg_id_asc", "lg_id_desc", "name_asc", "name_desc"] as const;

function optionalBoolean(params: URLSearchParams, field: string) {
  const value = params.get(field);
  if (value === null) return null;
  if (value === "true" || value === "false") return value === "true";
  invalidField(field, "Expected true or false.");
}

function parseCamperCursor(cursor: string | null, filterKey: string) {
  if (cursor === null) return { key: null, id: null };
  if (!/^[A-Za-z0-9_-]{1,4096}$/.test(cursor))
    invalidField("cursor", "Invalid cursor.");
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    invalidField("cursor", "Invalid cursor.");
  }
  if (
    !isObject(decoded) ||
    decoded.filterKey !== filterKey ||
    typeof decoded.key !== "string" ||
    decoded.key.includes("\0") ||
    typeof decoded.id !== "string" ||
    !UUID.test(decoded.id)
  )
    invalidField("cursor", "Invalid cursor or changed filters.");
  return { key: decoded.key, id: decoded.id };
}

export async function findCampers(params: URLSearchParams) {
  const query = params.get("q")?.trim() ?? "";
  const houseId = params.get("houseId");
  const onboarded = optionalBoolean(params, "onboarded");
  const active = optionalBoolean(params, "active");
  const sort = params.get("sort") ?? "lg_id_asc";
  const rawLimit = params.get("limit") ?? "25";

  if (query.length > 100 || query.includes("\0"))
    invalidField("q", "Search must be at most 100 characters.");
  if (houseId !== null) requireUuid(houseId, "houseId");
  if (!sorts.some((value) => value === sort))
    invalidField("sort", "Unsupported sort order.");
  if (!/^(?:[1-9][0-9]?|100)$/.test(rawLimit))
    invalidField("limit", "Expected an integer from 1 to 100.");
  const limit = Number(rawLimit);
  const filterKey = JSON.stringify([query, houseId, onboarded, active, sort]);
  const cursor = parseCamperCursor(params.get("cursor"), filterKey);
  const { data, error } = await authDatabase().rpc("admin_find_campers", {
    p_query: query,
    p_house: houseId,
    p_onboarded: onboarded,
    p_active: active,
    p_sort: sort,
    p_after_key: cursor.key,
    p_after_id: cursor.id,
    p_limit: limit + 1,
  });
  if (error) throw error;
  const rows = data as Array<{ camper: CamperRow; sort_key: string }>;
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    items: page.map(({ camper }) => camperResponse(camper)),
    nextCursor:
      last && rows.length > limit
        ? Buffer.from(
            JSON.stringify({
              key: last.sort_key,
              id: last.camper.id,
              filterKey,
            }),
          ).toString("base64url")
        : null,
  };
}

export async function getCamper(id: string) {
  const { data, error } = await authDatabase()
    .from("campers")
    .select(CAMPER_COLUMNS)
    .eq("id", id)
    .maybeSingle<CamperRow>();
  if (error) throw error;
  if (!data) throw new CamperApiError(404, "NOT_FOUND");
  return camperResponse(data);
}

export async function changeCamper(
  admin: AdminUser,
  id: string,
  operation: "update" | "deactivate" | "reactivate" | "reset-onboarding",
  changes: Record<string, string | null> = {},
  reason: string | null = null,
) {
  const { data, error } = await authDatabase().rpc("admin_change_camper", {
    p_admin: admin.id,
    p_camper: id,
    p_operation: operation,
    p_changes: changes,
    p_reason: reason,
  });
  if (error?.code === "42501") throw new CamperApiError(403, "FORBIDDEN");
  if (error?.code === "23503") invalidField("houseId", "House was not found.");
  if (error) throw error;
  if (!data?.id) throw new CamperApiError(404, "NOT_FOUND");
  return camperResponse(data as CamperRow);
}
