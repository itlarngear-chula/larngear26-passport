import { authDatabase } from "@/lib/auth/session";
import type { ValidationResult } from "@/lib/camper/profile";

export const HOUSE_MEMBERS_DEFAULT_LIMIT = 20;
export const HOUSE_MEMBERS_MAX_LIMIT = 50;
export const HOUSE_MEMBERS_MAX_OFFSET = 10_000;

export interface HouseDetail {
  id: string;
  name: string;
  color: string | null;
  themeKey: string | null;
  description: string | null;
  motto: string | null;
  imageReference: string | null;
}

export interface HouseMeResponse {
  house: HouseDetail | null;
}

export interface HouseMemberPublic {
  id: string;
  displayName: string | null;
  avatarKey: string | null;
}

export interface HouseMembersPagination {
  limit: number;
  offset: number;
  total: number;
  hasMore: boolean;
  nextOffset: number | null;
}

export interface HouseMembersResponse {
  members: Array<HouseMemberPublic>;
  pagination: HouseMembersPagination;
  hasHouse: boolean;
}

export interface MembersPaginationParams {
  limit: number;
  offset: number;
}

export interface HouseDetailDbRow {
  id: string;
  name: string;
  color: string | null;
  theme_key: string | null;
  description: string | null;
  motto: string | null;
  image_reference: string | null;
}

export interface HouseMemberDbRow {
  id: string;
  display_name: string | null;
  avatar_key: string | null;
}

const DIGITS_RE = /^\d+$/;

export function parseMembersPagination(
  searchParams: URLSearchParams,
): ValidationResult<MembersPaginationParams> {
  const details: Record<string, string> = {};
  let limit = HOUSE_MEMBERS_DEFAULT_LIMIT;
  let offset = 0;

  const rawLimit = searchParams.get("limit");
  if (rawLimit !== null && rawLimit !== "") {
    if (!DIGITS_RE.test(rawLimit)) {
      details.limit = "Limit must be a positive integer.";
    } else {
      const parsed = Number.parseInt(rawLimit, 10);
      if (parsed < 1 || parsed > HOUSE_MEMBERS_MAX_LIMIT) {
        details.limit = `Limit must be between 1 and ${HOUSE_MEMBERS_MAX_LIMIT}.`;
      } else {
        limit = parsed;
      }
    }
  }

  const rawOffset = searchParams.get("offset");
  if (rawOffset !== null && rawOffset !== "") {
    if (!DIGITS_RE.test(rawOffset)) {
      details.offset = "Offset must be a non-negative integer.";
    } else {
      const parsed = Number.parseInt(rawOffset, 10);
      if (parsed < 0 || parsed > HOUSE_MEMBERS_MAX_OFFSET) {
        details.offset = `Offset must be between 0 and ${HOUSE_MEMBERS_MAX_OFFSET}.`;
      } else {
        offset = parsed;
      }
    }
  }

  if (Object.keys(details).length > 0) {
    return { ok: false, details };
  }

  return { ok: true, value: { limit, offset } };
}

export function mapHouseDetailRow(row: HouseDetailDbRow): HouseDetail {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    themeKey: row.theme_key,
    description: row.description,
    motto: row.motto,
    imageReference: row.image_reference,
  };
}

/**
 * Projects strictly the approved public member fields so personal or internal
 * columns can never leak into API responses.
 */
export function mapHouseMemberRow(row: HouseMemberDbRow): HouseMemberPublic {
  return {
    id: row.id,
    displayName: row.display_name,
    avatarKey: row.avatar_key,
  };
}

const HOUSE_DETAIL_SELECT =
  "id,name,color,theme_key,description,motto,image_reference";
const HOUSE_MEMBER_PUBLIC_SELECT = "id,display_name,avatar_key";

export async function fetchMyHouse(
  houseId: string | null,
  database = authDatabase(),
): Promise<HouseMeResponse> {
  if (!houseId) {
    return { house: null };
  }

  const { data, error } = await database
    .from("houses")
    .select(HOUSE_DETAIL_SELECT)
    .eq("id", houseId)
    .maybeSingle();

  if (error) {
    throw new Error("Could not load house details");
  }

  if (!data) {
    return { house: null };
  }

  return { house: mapHouseDetailRow(data as unknown as HouseDetailDbRow) };
}

export async function fetchMyHouseMembers(
  houseId: string | null,
  pagination: MembersPaginationParams,
  database = authDatabase(),
): Promise<HouseMembersResponse> {
  if (!houseId) {
    return {
      members: [],
      pagination: {
        limit: pagination.limit,
        offset: pagination.offset,
        total: 0,
        hasMore: false,
        nextOffset: null,
      },
      hasHouse: false,
    };
  }

  const rangeEnd = pagination.offset + pagination.limit - 1;
  const { data, count, error } = await database
    .from("house_members_public")
    .select(HOUSE_MEMBER_PUBLIC_SELECT, { count: "exact" })
    .eq("house_id", houseId)
    .order("display_name", { ascending: true, nullsFirst: false })
    .order("id", { ascending: true })
    .range(pagination.offset, rangeEnd);

  if (error) {
    // PostgREST returns PGRST103 (416 Range Not Satisfiable) when offset is past the last row.
    if (error.code === "PGRST103") {
      let total = typeof count === "number" ? count : 0;
      if (typeof count !== "number") {
        const { count: exactCount } = await database
          .from("house_members_public")
          .select("id", { count: "exact", head: true })
          .eq("house_id", houseId);
        if (typeof exactCount === "number") total = exactCount;
      }
      return {
        members: [],
        pagination: {
          limit: pagination.limit,
          offset: pagination.offset,
          total,
          hasMore: false,
          nextOffset: null,
        },
        hasHouse: true,
      };
    }
    throw new Error("Could not load house members");
  }

  const rows = (data ?? []) as unknown as Array<HouseMemberDbRow>;
  const members = rows.map(mapHouseMemberRow);
  const total = typeof count === "number" ? count : members.length;
  const hasMore = pagination.offset + members.length < total;
  const nextOffset = hasMore ? pagination.offset + members.length : null;

  return {
    members,
    pagination: {
      limit: pagination.limit,
      offset: pagination.offset,
      total,
      hasMore,
      nextOffset,
    },
    hasHouse: true,
  };
}
