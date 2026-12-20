import { type NextRequest, NextResponse } from "next/server";

import type { AdminPermission } from "@/config/admin-permissions";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";

const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const HOUSE_IMAGE = /^\/images\/houses\/house-[1-8]\.png$/;
const HOUSE_COLUMNS =
  "id,name,color,theme_key,description,motto,image_reference,created_at,updated_at,member_count,onboarding_completed";
const MEMBER_COLUMNS =
  "id,lg_id,first_name,last_name,nickname,display_name,department,avatar_key,onboarding_completed_at,deactivated_at";

type HouseRow = {
  id: string;
  name: string;
  color: string | null;
  theme_key: string | null;
  description: string | null;
  motto: string | null;
  image_reference: string | null;
  created_at: string;
  updated_at: string;
  member_count: number;
  onboarding_completed: number;
};

type MemberRow = {
  id: string;
  lg_id: string;
  first_name: string | null;
  last_name: string | null;
  nickname: string | null;
  display_name: string | null;
  department: string | null;
  avatar_key: string | null;
  onboarding_completed_at: string | null;
  deactivated_at: string | null;
};

class HouseApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly field?: string;

  constructor(message: string, status: number, code: string, field?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

function invalidField(field: string, message: string): never {
  throw new HouseApiError(message, 400, "VALIDATION_ERROR", field);
}

export async function houseRequest(
  request: NextRequest,
  permission: AdminPermission,
  handler: (adminId: string) => Promise<unknown>,
) {
  const auth = await requireAdminPermission(request, permission);
  if (!auth.ok) return auth.response;
  if (request.method === "PATCH") {
    const origin = requireSameOrigin(request);
    if (!origin.ok) return origin.response;
  }

  try {
    return NextResponse.json(await handler(auth.user.id), {
      headers: AUTH_NO_STORE,
    });
  } catch (error) {
    if (error instanceof HouseApiError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            details: error.field
              ? [{ field: error.field, message: error.message }]
              : undefined,
          },
        },
        { status: error.status, headers: AUTH_NO_STORE },
      );
    }
    console.error("Admin house request failed");
    return authError("INTERNAL_ERROR", 500).response;
  }
}

export function requireHouseId(id: string) {
  if (!UUID.test(id)) invalidField("id", "Expected a house UUID.");
  return id;
}

function houseResponse(row: HouseRow) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    themeKey: row.theme_key,
    description: row.description,
    motto: row.motto,
    imageReference: row.image_reference,
    memberCount: row.member_count,
    onboardingCompleted: row.onboarding_completed,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listAdminHouses() {
  const { data, error } = await authDatabase()
    .from("admin_house_overview")
    .select(HOUSE_COLUMNS)
    // theme_key is "house-1".."house-8": list houses in camp order.
    .order("theme_key", { nullsFirst: false })
    .order("name")
    .order("id");
  if (error) throw error;
  return { items: (data as Array<HouseRow>).map(houseResponse) };
}

export async function getAdminHouse(id: string, params: URLSearchParams) {
  const limit = params.get("limit") ?? "25";
  const cursor = params.get("cursor");
  if (!/^(?:[1-9][0-9]?|100)$/.test(limit))
    invalidField("limit", "Expected an integer from 1 to 100.");
  if (cursor !== null && !UUID.test(cursor))
    invalidField("cursor", "Invalid member cursor.");
  const pageSize = Number(limit);

  const database = authDatabase();
  const { data: house, error } = await database
    .from("admin_house_overview")
    .select(HOUSE_COLUMNS)
    .eq("id", id)
    .maybeSingle<HouseRow>();
  if (error) throw error;
  if (!house) throw new HouseApiError("House was not found.", 404, "NOT_FOUND");

  let query = database
    .from("campers")
    .select(MEMBER_COLUMNS)
    .eq("house_id", id)
    .order("id")
    .limit(pageSize + 1);
  if (cursor) query = query.gt("id", cursor);
  const { data, error: membersError } = await query;
  if (membersError) throw membersError;

  const members = (data as Array<MemberRow>).slice(0, pageSize);
  return {
    house: houseResponse(house),
    members: {
      items: members.map((member) => ({
        id: member.id,
        lgId: member.lg_id,
        firstName: member.first_name,
        lastName: member.last_name,
        nickname: member.nickname,
        displayName: member.display_name,
        department: member.department,
        avatarKey: member.avatar_key,
        onboardingCompletedAt: member.onboarding_completed_at,
        deactivatedAt: member.deactivated_at,
      })),
      nextCursor: data.length > pageSize ? (members.at(-1)?.id ?? null) : null,
    },
  };
}

const editableFields = {
  description: { column: "description", maxLength: 500 },
  motto: { column: "motto", maxLength: 160 },
  imageReference: { column: "image_reference", maxLength: 256 },
} as const;

export function parseHousePatch(body: unknown) {
  if (
    typeof body !== "object" ||
    body === null ||
    Array.isArray(body) ||
    Object.keys(body).length === 0
  ) {
    invalidField("body", "Provide at least one editable house field.");
  }
  const patch: Record<string, string | null> = {};

  for (const [field, value] of Object.entries(
    body as Record<string, unknown>,
  )) {
    if (!Object.hasOwn(editableFields, field))
      invalidField(field, "This field cannot be edited.");
    const { column, maxLength } =
      editableFields[field as keyof typeof editableFields];
    if (value === null) {
      patch[column] = null;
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
    if (field === "imageReference" && !HOUSE_IMAGE.test(value.trim())) {
      invalidField(field, "Choose one of the eight house image references.");
    }
    patch[column] = value.trim();
  }
  return patch;
}

export async function readHousePatch(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) invalidField("body", "Expected a JSON object.");

  let body: unknown;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        void reader.cancel().catch(() => {});
        throw new HouseApiError(
          "Request body is too large.",
          413,
          "PAYLOAD_TOO_LARGE",
        );
      }
      text += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(text + decoder.decode());
  } catch (error) {
    if (error instanceof HouseApiError) throw error;
    invalidField("body", "Expected a UTF-8 JSON object.");
  } finally {
    reader.releaseLock();
  }
  return parseHousePatch(body);
}

export async function patchAdminHouse(
  adminId: string,
  houseId: string,
  patch: ReturnType<typeof parseHousePatch>,
) {
  const { data, error } = await authDatabase().rpc("admin_patch_house", {
    p_admin: adminId,
    p_house: houseId,
    p_patch: patch,
  });
  if (error?.code === "42501")
    throw new HouseApiError("House editing is restricted.", 403, "FORBIDDEN");
  if (error?.code === "23514")
    invalidField("body", "The house patch contains invalid values.");
  if (error) throw error;
  if (!data) throw new HouseApiError("House was not found.", 404, "NOT_FOUND");
  return { house: houseResponse(data as HouseRow) };
}
