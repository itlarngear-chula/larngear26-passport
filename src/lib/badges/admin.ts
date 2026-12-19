import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 32-character unambiguous alphabet (A-Z and 2-9 excluding O, I, 0, 1).
 * Because 32 divides 256 evenly, `byte & 31` has zero modulo bias.
 */
const MANUAL_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MANUAL_CODE_LENGTH = 8;
const MAX_BOOTH_NAME = 120;
const MAX_ABBREVIATION = 32;
const MAX_BADGE_IMAGE = 500;
const SCAN_PAGE_SIZE = 1000;
const MAX_REGENERATE_RETRIES = 5;

const FORBIDDEN_UPDATE_FIELDS = new Set([
  "id",
  "number",
  "qrToken",
  "qr_token",
  "manualCode",
  "manual_code",
  "updatedAt",
  "updated_at",
  "updatedBy",
  "updated_by",
]);

export interface AdminBoothRow {
  id: string;
  number: number;
  name: string;
  abbreviation: string;
  badge_image: string | null;
  qr_token: string;
  manual_code: string;
  is_active: boolean;
  updated_at: string;
  updated_by: string | null;
}

export interface AdminHouseRow {
  id: string;
  name: string;
  color: string | null;
}

export interface AdminScanProjectionRow {
  house_id: string;
  booth_id: string;
}

export interface AdminBoothItem {
  id: string;
  number: number;
  name: string;
  abbreviation: string;
  badgeImage: string | null;
  isActive: boolean;
  qrToken: string;
  manualCode: string;
  scanCount: number;
  updatedAt: string;
  updatedBy: string | null;
}

export interface AdminRegenerateQrResponse {
  boothId: string;
  number: number;
  name: string;
  abbreviation: string;
  qrPayload: string;
  manualCode: string;
  updatedAt: string;
  updatedBy: string;
}

export interface AdminBoothSummaryItem {
  boothId: string;
  number: number;
  name: string;
  abbreviation: string;
  isActive: boolean;
  uniqueScans: number;
}

export interface AdminHouseBoothCount {
  boothId: string;
  number: number;
  uniqueScans: number;
}

export interface AdminHouseSummaryItem {
  houseId: string;
  houseName: string;
  color: string | null;
  totalUniqueScans: number;
  booths: Array<AdminHouseBoothCount>;
}

export interface AdminBadgeSummaryResponse {
  totalUniqueScans: number;
  booths: Array<AdminBoothSummaryItem>;
  houses: Array<AdminHouseSummaryItem>;
}

export interface AdminBoothUpdateInput {
  name?: string;
  abbreviation?: string;
  badgeImage?: string | null;
  isActive?: boolean;
}

export function isValidUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function generateQrToken(): string {
  // 24 random bytes -> 32 base64url characters (192 bits entropy, no whitespace)
  return randomBytes(24).toString("base64url");
}

export function generateManualCode(): string {
  const bytes = randomBytes(MANUAL_CODE_LENGTH);
  let out = "";
  for (let i = 0; i < MANUAL_CODE_LENGTH; i += 1) {
    out += MANUAL_CODE_ALPHABET[bytes[i] & 31];
  }
  return out;
}

function isSafeBadgeImage(value: string): boolean {
  if (value.length === 0 || value.length > MAX_BADGE_IMAGE) return false;
  if (/\s/.test(value) || value.includes("\0") || value.includes("..")) {
    return false;
  }
  if (value.startsWith("/")) {
    return !value.startsWith("//");
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function parseAdminBoothUpdateInput(
  body: unknown,
):
  | { ok: true; value: AdminBoothUpdateInput }
  | { ok: false; details: Record<string, string> } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return {
      ok: false,
      details: { _body: "Request body must be a JSON object." },
    };
  }

  const record = body as Record<string, unknown>;
  const details: Record<string, string> = {};
  const value: AdminBoothUpdateInput = {};

  for (const key of Object.keys(record)) {
    if (FORBIDDEN_UPDATE_FIELDS.has(key)) {
      details[key] = `${key} cannot be modified via this endpoint.`;
    }
  }

  if ("name" in record) {
    if (typeof record.name !== "string" || record.name.includes("\0")) {
      details.name = "name must be a valid string.";
    } else {
      const trimmed = record.name.trim();
      if (!trimmed || trimmed.length > MAX_BOOTH_NAME) {
        details.name = `name must be 1..${MAX_BOOTH_NAME} characters.`;
      } else {
        value.name = trimmed;
      }
    }
  }

  if ("abbreviation" in record) {
    if (
      typeof record.abbreviation !== "string" ||
      record.abbreviation.includes("\0")
    ) {
      details.abbreviation = "abbreviation must be a valid string.";
    } else {
      const trimmed = record.abbreviation.trim();
      if (!trimmed || trimmed.length > MAX_ABBREVIATION) {
        details.abbreviation = `abbreviation must be 1..${MAX_ABBREVIATION} characters.`;
      } else {
        value.abbreviation = trimmed;
      }
    }
  }

  if ("badgeImage" in record) {
    if (record.badgeImage === null) {
      value.badgeImage = null;
    } else if (typeof record.badgeImage !== "string") {
      details.badgeImage = "badgeImage must be a string or null.";
    } else {
      const trimmed = record.badgeImage.trim();
      if (trimmed === "") {
        value.badgeImage = null;
      } else if (!isSafeBadgeImage(trimmed)) {
        details.badgeImage =
          "badgeImage must be a safe relative path (/...) or https:// URL.";
      } else {
        value.badgeImage = trimmed;
      }
    }
  }

  if ("isActive" in record) {
    if (typeof record.isActive !== "boolean") {
      details.isActive = "isActive must be a boolean.";
    } else {
      value.isActive = record.isActive;
    }
  }

  if (Object.keys(details).length > 0) {
    return { ok: false, details };
  }

  if (Object.keys(value).length === 0) {
    return {
      ok: false,
      details: {
        _body:
          "Provide at least one editable field: name, abbreviation, badgeImage, or isActive.",
      },
    };
  }

  return { ok: true, value };
}

export function buildAdminBoothList(
  booths: ReadonlyArray<AdminBoothRow>,
  scans: ReadonlyArray<AdminScanProjectionRow>,
): Array<AdminBoothItem> {
  const countByBooth = new Map<string, number>();
  for (const scan of scans) {
    countByBooth.set(scan.booth_id, (countByBooth.get(scan.booth_id) ?? 0) + 1);
  }

  return [...booths]
    .sort((a, b) => a.number - b.number)
    .map((booth) => ({
      id: booth.id,
      number: booth.number,
      name: booth.name,
      abbreviation: booth.abbreviation,
      badgeImage: booth.badge_image,
      isActive: booth.is_active,
      qrToken: booth.qr_token,
      manualCode: booth.manual_code,
      scanCount: countByBooth.get(booth.id) ?? 0,
      updatedAt: booth.updated_at,
      updatedBy: booth.updated_by,
    }));
}

export function buildAdminBadgeSummary(
  houses: ReadonlyArray<AdminHouseRow>,
  booths: ReadonlyArray<
    Pick<AdminBoothRow, "id" | "number" | "name" | "abbreviation" | "is_active">
  >,
  scans: ReadonlyArray<AdminScanProjectionRow>,
): AdminBadgeSummaryResponse {
  const sortedBooths = [...booths].sort((a, b) => a.number - b.number);
  const sortedHouses = [...houses].sort((a, b) =>
    a.name.localeCompare(b.name, "th"),
  );

  const countByBooth = new Map<string, number>();
  const countByHouse = new Map<string, number>();
  const countByHouseBooth = new Map<string, number>();

  for (const scan of scans) {
    countByBooth.set(scan.booth_id, (countByBooth.get(scan.booth_id) ?? 0) + 1);
    countByHouse.set(scan.house_id, (countByHouse.get(scan.house_id) ?? 0) + 1);
    const key = `${scan.house_id}:${scan.booth_id}`;
    countByHouseBooth.set(key, (countByHouseBooth.get(key) ?? 0) + 1);
  }

  const boothItems: Array<AdminBoothSummaryItem> = sortedBooths.map((b) => ({
    boothId: b.id,
    number: b.number,
    name: b.name,
    abbreviation: b.abbreviation,
    isActive: b.is_active,
    uniqueScans: countByBooth.get(b.id) ?? 0,
  }));

  const houseItems: Array<AdminHouseSummaryItem> = sortedHouses.map((h) => ({
    houseId: h.id,
    houseName: h.name,
    color: h.color,
    totalUniqueScans: countByHouse.get(h.id) ?? 0,
    booths: sortedBooths.map((b) => ({
      boothId: b.id,
      number: b.number,
      uniqueScans: countByHouseBooth.get(`${h.id}:${b.id}`) ?? 0,
    })),
  }));

  return {
    totalUniqueScans: scans.length,
    booths: boothItems,
    houses: houseItems,
  };
}

/**
 * Fetches all badge_scans rows (house_id, booth_id) with deterministic pagination
 * so results are never silently truncated by PostgREST's 1,000-row default cap.
 */
async function fetchAllBadgeScanProjections(
  database: SupabaseClient,
): Promise<Array<AdminScanProjectionRow>> {
  const all: Array<AdminScanProjectionRow> = [];
  let offset = 0;

  while (true) {
    const { data, error } = await database
      .from("badge_scans")
      .select("house_id, booth_id")
      .order("id", { ascending: true })
      .range(offset, offset + SCAN_PAGE_SIZE - 1);

    if (error) {
      throw new Error(`Failed to fetch badge scans: ${error.message}`);
    }

    const page = (data ?? []) as Array<AdminScanProjectionRow>;
    all.push(...page);
    if (page.length < SCAN_PAGE_SIZE) {
      break;
    }
    offset += SCAN_PAGE_SIZE;
  }

  return all;
}

export async function listAdminBadgeBooths(
  database: SupabaseClient,
): Promise<{ booths: Array<AdminBoothItem> }> {
  const [boothsRes, scans] = await Promise.all([
    database
      .from("badge_booths")
      .select(
        "id, number, name, abbreviation, badge_image, qr_token, manual_code, is_active, updated_at, updated_by",
      )
      .order("number", { ascending: true }),
    fetchAllBadgeScanProjections(database),
  ]);

  if (boothsRes.error) {
    throw new Error(`Failed to fetch badge booths: ${boothsRes.error.message}`);
  }

  return {
    booths: buildAdminBoothList(
      (boothsRes.data ?? []) as Array<AdminBoothRow>,
      scans,
    ),
  };
}

export interface AdminBoothAuditSnapshot {
  name: string;
  abbreviation: string;
  badgeImage: string | null;
  isActive: boolean;
}

export async function updateAdminBadgeBooth(
  database: SupabaseClient,
  boothId: string,
  adminId: string,
  patch: AdminBoothUpdateInput,
): Promise<{
  before: AdminBoothAuditSnapshot;
  after: AdminBoothAuditSnapshot;
  booth: AdminBoothItem;
} | null> {
  const { data: existing, error: readError } = await database
    .from("badge_booths")
    .select("name, abbreviation, badge_image, is_active")
    .eq("id", boothId)
    .maybeSingle();

  if (readError) {
    throw new Error(`Failed to read badge booth: ${readError.message}`);
  }
  if (!existing) return null;

  const prevRow = existing as {
    name: string;
    abbreviation: string;
    badge_image: string | null;
    is_active: boolean;
  };

  const dbPatch: Record<string, unknown> = {
    updated_by: adminId,
  };
  if (patch.name !== undefined) dbPatch.name = patch.name;
  if (patch.abbreviation !== undefined)
    dbPatch.abbreviation = patch.abbreviation;
  if (patch.badgeImage !== undefined) dbPatch.badge_image = patch.badgeImage;
  if (patch.isActive !== undefined) dbPatch.is_active = patch.isActive;

  const { data, error } = await database
    .from("badge_booths")
    .update(dbPatch)
    .eq("id", boothId)
    .select(
      "id, number, name, abbreviation, badge_image, qr_token, manual_code, is_active, updated_at, updated_by",
    )
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to update badge booth: ${error.message}`);
  }
  if (!data) return null;

  const { count, error: countError } = await database
    .from("badge_scans")
    .select("id", { count: "exact", head: true })
    .eq("booth_id", boothId);

  if (countError) {
    throw new Error(`Failed to count booth scans: ${countError.message}`);
  }

  const row = data as AdminBoothRow;
  return {
    before: {
      name: prevRow.name,
      abbreviation: prevRow.abbreviation,
      badgeImage: prevRow.badge_image,
      isActive: prevRow.is_active,
    },
    after: {
      name: row.name,
      abbreviation: row.abbreviation,
      badgeImage: row.badge_image,
      isActive: row.is_active,
    },
    booth: {
      id: row.id,
      number: row.number,
      name: row.name,
      abbreviation: row.abbreviation,
      badgeImage: row.badge_image,
      isActive: row.is_active,
      qrToken: row.qr_token,
      manualCode: row.manual_code,
      scanCount: count ?? 0,
      updatedAt: row.updated_at,
      updatedBy: row.updated_by,
    },
  };
}

export interface RegenerateQrRepository {
  findBoothCredentials(
    boothId: string,
  ): Promise<{ qr_token: string; manual_code: string } | null>;
  updateBoothCredentials(
    boothId: string,
    input: {
      previousQrToken: string;
      qrToken: string;
      manualCode: string;
      adminId: string;
    },
  ): Promise<
    | { status: "updated"; booth: AdminBoothRow }
    | { status: "conflict" }
    | { status: "collision" }
  >;
}

export function createSupabaseRegenerateQrRepo(
  database: SupabaseClient,
): RegenerateQrRepository {
  return {
    async findBoothCredentials(boothId) {
      const { data, error } = await database
        .from("badge_booths")
        .select("qr_token, manual_code")
        .eq("id", boothId)
        .maybeSingle();
      if (error) {
        throw new Error(`Failed to read booth credentials: ${error.message}`);
      }
      return (data as { qr_token: string; manual_code: string } | null) ?? null;
    },

    async updateBoothCredentials(
      boothId,
      { previousQrToken, qrToken, manualCode, adminId },
    ) {
      const { data, error } = await database
        .from("badge_booths")
        .update({
          qr_token: qrToken,
          manual_code: manualCode,
          updated_by: adminId,
        })
        .eq("id", boothId)
        .eq("qr_token", previousQrToken)
        .select(
          "id, number, name, abbreviation, badge_image, qr_token, manual_code, is_active, updated_at, updated_by",
        )
        .maybeSingle();

      if (error) {
        if (error.code === "23505") {
          return { status: "collision" };
        }
        throw new Error(`Failed to regenerate booth QR: ${error.message}`);
      }
      if (!data) return { status: "conflict" };
      return { status: "updated", booth: data as AdminBoothRow };
    },
  };
}

export type RegenerateAdminBoothQrOutcome =
  | { status: "updated"; data: AdminRegenerateQrResponse }
  | { status: "not_found" }
  | { status: "conflict" };

/**
 * Atomically regenerates BOTH qr_token and manual_code for a booth, ensuring
 * neither matches the previous value, retrying cleanly on rare 23505 collisions,
 * and returning `conflict` if another Admin regenerated concurrently.
 */
export async function regenerateAdminBoothQr(
  repo: RegenerateQrRepository,
  boothId: string,
  adminId: string,
  generators: {
    qrToken?: () => string;
    manualCode?: () => string;
  } = {},
): Promise<RegenerateAdminBoothQrOutcome> {
  const existing = await repo.findBoothCredentials(boothId);
  if (!existing) return { status: "not_found" };

  const makeQr = generators.qrToken ?? generateQrToken;
  const makeManual = generators.manualCode ?? generateManualCode;

  for (let attempt = 0; attempt < MAX_REGENERATE_RETRIES; attempt += 1) {
    let qrToken = makeQr();
    for (
      let tries = 0;
      tries < MAX_REGENERATE_RETRIES && qrToken === existing.qr_token;
      tries += 1
    ) {
      qrToken = makeQr();
    }

    let manualCode = makeManual();
    for (
      let tries = 0;
      tries < MAX_REGENERATE_RETRIES && manualCode === existing.manual_code;
      tries += 1
    ) {
      manualCode = makeManual();
    }

    if (qrToken === existing.qr_token || manualCode === existing.manual_code) {
      continue;
    }

    const result = await repo.updateBoothCredentials(boothId, {
      previousQrToken: existing.qr_token,
      qrToken,
      manualCode,
      adminId,
    });

    if (result.status === "conflict") return { status: "conflict" };
    if (result.status === "collision") continue;

    return {
      status: "updated",
      data: {
        boothId: result.booth.id,
        number: result.booth.number,
        name: result.booth.name,
        abbreviation: result.booth.abbreviation,
        qrPayload: result.booth.qr_token,
        manualCode: result.booth.manual_code,
        updatedAt: result.booth.updated_at,
        updatedBy: result.booth.updated_by ?? adminId,
      },
    };
  }

  throw new Error(
    "Failed to generate unique QR token and manual code after maximum retries",
  );
}

export async function getAdminBadgeSummary(
  database: SupabaseClient,
): Promise<AdminBadgeSummaryResponse> {
  const [housesRes, boothsRes, scans] = await Promise.all([
    database.from("houses").select("id, name, color"),
    database
      .from("badge_booths")
      .select("id, number, name, abbreviation, is_active")
      .order("number", { ascending: true }),
    fetchAllBadgeScanProjections(database),
  ]);

  if (housesRes.error) {
    throw new Error(`Failed to fetch houses: ${housesRes.error.message}`);
  }
  if (boothsRes.error) {
    throw new Error(`Failed to fetch badge booths: ${boothsRes.error.message}`);
  }

  return buildAdminBadgeSummary(
    (housesRes.data ?? []) as Array<AdminHouseRow>,
    (boothsRes.data ?? []) as Array<
      Pick<
        AdminBoothRow,
        "id" | "number" | "name" | "abbreviation" | "is_active"
      >
    >,
    scans,
  );
}
