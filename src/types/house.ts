/**
 * Wire types for /api/houses/me*. Mirrors docs/api/camper.md (IT-02-BE-03).
 * Both endpoints are scoped to the session's house; there is no house id
 * parameter.
 */

export const HOUSE_MEMBERS_DEFAULT_LIMIT = 20;
export const HOUSE_MEMBERS_MAX_LIMIT = 50;
export const HOUSE_MEMBERS_MAX_OFFSET = 10_000;

export type HouseDetail = {
  id: string;
  name: string;
  /** Hex, e.g. "#RRGGBB". */
  color: string | null;
  themeKey: string | null;
  description: string | null;
  motto: string | null;
  /** e.g. "/houses/house-1.png" */
  imageReference: string | null;
};

/** 200 from GET /api/houses/me. house is null when none is assigned. */
export type HouseMeResponse = { house: HouseDetail | null };

/** Public fields only: no lgId, legal names or department. */
export type HouseMember = {
  id: string;
  displayName: string | null;
  avatarKey: string | null;
};

export type HouseMembersPagination = {
  limit: number;
  offset: number;
  total: number;
  hasMore: boolean;
  nextOffset: number | null;
};

/**
 * 200 from GET /api/houses/me/members. Ordered by displayName (nulls last),
 * then id. With no house: members [], total 0, hasHouse false.
 */
export type HouseMembersResponse = {
  members: Array<HouseMember>;
  pagination: HouseMembersPagination;
  hasHouse: boolean;
};

/** Query params. limit 1-50 (default 20), offset 0-10000 (default 0). */
export type HouseMembersParams = {
  limit?: number;
  offset?: number;
};
