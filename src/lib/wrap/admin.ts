import { type NextRequest, NextResponse } from "next/server";
import { validateAdminSlides } from "@/components/wrap/admin/wrap-admin-validation";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import {
  applyHouseEdits,
  buildCamperWrapSlides,
  sanitizeWrapPhotos,
  type WrapBooth,
  type WrapHouseContent,
  type WrapHouseFacts,
} from "@/lib/wrap/slides";
import type {
  AdminGenerateWrapResponse,
  AdminHouseWrapDetail,
  AdminListWrapResponse,
  AdminWrapHouseSummary,
  AdminWrapSettings,
  WrapErrorCode,
  WrapHouseSummary,
  WrapSlide,
  WrapSnapshot,
  WrapSnapshotStatus,
} from "@/types/wrap";

type Database = ReturnType<typeof authDatabase>;
type Context = { database: Database; adminId: string };

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 128 * 1024;
const MAX_TEXT = 200;
const SNAPSHOT_META =
  "id,house_id,camper_id,version,status,generated_at,updated_at,published_at,published_by";

export class WrapRequestError extends Error {
  readonly code: WrapErrorCode;
  readonly status: number;
  readonly details?: Record<string, string>;

  constructor(
    code: WrapErrorCode,
    status: number,
    details?: Record<string, string>,
  ) {
    super(code);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

interface SnapshotRow {
  id: string;
  house_id: string;
  camper_id: string;
  version: number;
  status: WrapSnapshotStatus;
  generated_at: string;
  updated_at: string;
  published_at: string | null;
  published_by: string | null;
  slides?: unknown;
}

interface HouseRow {
  id: string;
  name: string;
  color: string;
  theme_key: string;
}

function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: AUTH_NO_STORE });
}

function errorResponse(error: WrapRequestError) {
  return json(
    { error: { code: error.code, details: error.details } },
    error.status,
  );
}

/** Admin guard shared by every `/api/admin/wrap` route. */
export async function withAdminWrap(
  request: NextRequest,
  permission: "wrap.edit" | "wrap.publish",
  run: (context: Context) => Promise<unknown>,
) {
  const auth = await requireAdminPermission(request, permission);
  if (!auth.ok) return auth.response;
  if (request.method !== "GET") {
    const origin = requireSameOrigin(request);
    if (!origin.ok) return origin.response;
  }
  try {
    return json(await run({ database: authDatabase(), adminId: auth.user.id }));
  } catch (error) {
    if (error instanceof WrapRequestError) return errorResponse(error);
    console.error("Admin Wrap operation failed", error);
    return errorResponse(new WrapRequestError("INTERNAL_ERROR", 500));
  }
}

export function requireUuid(value: string) {
  if (!UUID.test(value)) throw new WrapRequestError("NOT_FOUND", 404);
  return value;
}

export async function readJsonObject(request: NextRequest, optional = false) {
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES)
    throw new WrapRequestError("VALIDATION_ERROR", 413);
  if (optional && text.trim() === "") return {};
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value === "object" && value !== null && !Array.isArray(value))
      return value as Record<string, unknown>;
  } catch {
    // Falls through to the validation error.
  }
  throw new WrapRequestError("VALIDATION_ERROR", 400, {
    body: "Expected a JSON object.",
  });
}

function rpcFailure(error: { message?: string } | null) {
  const message = error?.message ?? "";
  if (/WRAP_VERSION_NOT_(DRAFT|PUBLISHED)/.test(message))
    return new WrapRequestError("CONFLICT", 409);
  if (message.includes("WRAP_HOUSE_NOT_FOUND"))
    return new WrapRequestError("NOT_FOUND", 404);
  return new Error(`Wrap RPC failed: ${message}`);
}

function toHouseSummary(row: HouseRow): WrapHouseSummary {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    themeKey: row.theme_key,
  } as WrapHouseSummary;
}

function toSnapshot(row: SnapshotRow): WrapSnapshot {
  return {
    id: row.id,
    houseId: row.house_id,
    version: row.version,
    status: row.status,
    slides: Array.isArray(row.slides) ? (row.slides as Array<WrapSlide>) : [],
    generatedAt: row.generated_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
    publishedBy: row.published_by,
  };
}

async function loadHouses(database: Database): Promise<Array<HouseRow>> {
  const { data, error } = await database
    .from("houses")
    .select("id,name,color,theme_key")
    .order("name");
  if (error) throw new Error("Could not load houses");
  return data as Array<HouseRow>;
}

async function loadHouse(database: Database, houseId: string) {
  const { data, error } = await database
    .from("houses")
    .select("id,name,color,theme_key")
    .eq("id", requireUuid(houseId))
    .maybeSingle();
  if (error) throw new Error("Could not load house");
  if (!data) throw new WrapRequestError("NOT_FOUND", 404);
  return data as HouseRow;
}

/**
 * One camper's snapshot stands in for a whole house version in the admin
 * panel; the house-level fields are the same in every camper's copy.
 */
async function representative(
  database: Database,
  houseId: string,
  status: "draft" | "published",
  withSlides: boolean,
): Promise<SnapshotRow | null> {
  const { data, error } = await database
    .from("wrap_snapshots")
    .select(withSlides ? `${SNAPSHOT_META},slides` : SNAPSHOT_META)
    .eq("house_id", houseId)
    .eq("status", status)
    .order("camper_id")
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not load Wrap snapshot");
  return data as SnapshotRow | null;
}

async function loadSnapshot(database: Database, id: string) {
  const { data, error } = await database
    .from("wrap_snapshots")
    .select(SNAPSHOT_META)
    .eq("id", requireUuid(id))
    .maybeSingle();
  if (error) throw new Error("Could not load Wrap snapshot");
  if (!data) throw new WrapRequestError("NOT_FOUND", 404);
  return data as SnapshotRow;
}

async function representativeOf(
  database: Database,
  houseId: string,
  status: "draft" | "published",
) {
  const row = await representative(database, houseId, status, true);
  if (!row) throw new WrapRequestError("CONFLICT", 409);
  return toSnapshot(row);
}

async function loadSettings(database: Database): Promise<AdminWrapSettings> {
  const { data, error } = await database
    .from("wrap_settings")
    .select("is_open,opens_at")
    .eq("id", 1)
    .single();
  if (error) throw new Error("Could not load Wrap settings");
  return { isOpen: data.is_open, opensAt: data.opens_at };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listWrap({
  database,
}: Context): Promise<AdminListWrapResponse> {
  const [settings, houses] = await Promise.all([
    loadSettings(database),
    loadHouses(database),
  ]);
  const summaries = await Promise.all(
    houses.map(async (house): Promise<AdminWrapHouseSummary> => {
      const [draft, published] = await Promise.all([
        representative(database, house.id, "draft", false),
        representative(database, house.id, "published", false),
      ]);
      return {
        house: toHouseSummary(house),
        draftSnapshot: draft && {
          id: draft.id,
          version: draft.version,
          updatedAt: draft.updated_at,
          generatedAt: draft.generated_at,
        },
        publishedSnapshot: published && {
          id: published.id,
          version: published.version,
          publishedAt: published.published_at,
          publishedBy: published.published_by,
        },
      };
    }),
  );
  return { settings, houses: summaries };
}

export async function getHouseWrap(
  { database }: Context,
  houseId: string,
): Promise<AdminHouseWrapDetail> {
  const house = await loadHouse(database, houseId);
  const [draft, published] = await Promise.all([
    representative(database, house.id, "draft", true),
    representative(database, house.id, "published", true),
  ]);
  return {
    house: toHouseSummary(house),
    draft: draft && toSnapshot(draft),
    published: published && toSnapshot(published),
  };
}

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------

interface FactsRow {
  house_id: string;
  house_name: string;
  mini_game_points: number | string;
  total_gear: number | string;
  badge_count: number;
  message_count: number;
}

async function loadGenerationData(database: Database) {
  const [facts, content, booths] = await Promise.all([
    database.rpc("wrap_house_facts"),
    database
      .from("wrap_house_content")
      .select("house_id,letter_text,letter_signoff,photos"),
    database
      .from("badge_booths_public")
      .select("id,number,abbreviation,badge_image")
      .eq("is_active", true),
  ]);
  if (facts.error) throw new Error("Could not load Wrap house facts");
  if (content.error) throw new Error("Could not load Wrap house content");
  if (booths.error) throw new Error("Could not load badge booths");

  const houses: Array<WrapHouseFacts> = (facts.data as Array<FactsRow>).map(
    (row) => ({
      id: row.house_id,
      name: row.house_name,
      miniGamePoints: Number(row.mini_game_points),
      totalGear: Number(row.total_gear),
      badgeCount: row.badge_count,
      messageCount: row.message_count,
    }),
  );
  const contentByHouse = new Map<string, WrapHouseContent>(
    (
      content.data as Array<{
        house_id: string;
        letter_text: string;
        letter_signoff: string;
        photos: unknown;
      }>
    ).map((row) => [
      row.house_id,
      {
        letterText: row.letter_text,
        letterSignoff: row.letter_signoff,
        photos: sanitizeWrapPhotos(row.photos),
      },
    ]),
  );
  const boothList: Array<WrapBooth> = (
    booths.data as Array<{
      id: string;
      number: number;
      abbreviation: string;
      badge_image: string | null;
    }>
  ).map((row) => ({
    id: row.id,
    number: row.number,
    abbreviation: row.abbreviation,
    badgeImage: row.badge_image,
  }));
  return { houses, contentByHouse, booths: boothList };
}

async function generateHouse(
  database: Database,
  house: WrapHouseFacts,
  data: Awaited<ReturnType<typeof loadGenerationData>>,
): Promise<WrapSnapshot | null> {
  const { data: campers, error } = await database.rpc(
    "wrap_house_camper_booths",
    { p_house_id: house.id },
  );
  if (error) throw new Error("Could not load house campers");

  const rows = (
    campers as Array<{ camper_id: string; booth_ids: Array<string> }>
  ).map((camper) => ({
    camper_id: camper.camper_id,
    slides: buildCamperWrapSlides({
      house,
      houses: data.houses,
      content: data.contentByHouse.get(house.id) ?? null,
      booths: data.booths,
      earnedBoothIds: new Set(camper.booth_ids ?? []),
    }),
  }));
  if (rows.length === 0) return null;

  const { error: rpcError } = await database.rpc("create_wrap_drafts", {
    p_house_id: house.id,
    p_rows: rows,
  });
  if (rpcError) throw rpcFailure(rpcError);
  return representativeOf(database, house.id, "draft");
}

export async function generateWrap(
  { database }: Context,
  request: NextRequest,
): Promise<AdminGenerateWrapResponse> {
  const body = await readJsonObject(request, true);
  const target = body.houseId ?? "all";
  if (typeof target !== "string" || (target !== "all" && !UUID.test(target)))
    throw new WrapRequestError("VALIDATION_ERROR", 400, {
      houseId: 'Must be a house id or "all".',
    });

  const data = await loadGenerationData(database);
  const targets =
    target === "all"
      ? data.houses
      : data.houses.filter((house) => house.id === target);
  if (targets.length === 0) throw new WrapRequestError("NOT_FOUND", 404);

  const snapshots: Array<WrapSnapshot> = [];
  for (const house of targets) {
    const snapshot = await generateHouse(database, house, data);
    if (snapshot) snapshots.push(snapshot);
  }
  if (target !== "all" && snapshots.length === 0)
    throw new WrapRequestError("VALIDATION_ERROR", 422, {
      houseId: "This house has no active campers.",
    });
  return { snapshots };
}

// ---------------------------------------------------------------------------
// Editing and publishing
// ---------------------------------------------------------------------------

const STRING_FIELDS = new Set([
  "title",
  "swipeHint",
  "houseName",
  "headline",
  "subline",
  "label",
  "unit",
  "teaser",
  "tapHint",
  "text",
  "signoff",
  "subtitle",
  "message",
]);
const COUNT_FIELDS = new Set(["days", "count", "points", "percentAbove"]);

/** Checks field types the shared client validator takes for granted. */
function checkSlideFields(slides: Array<WrapSlide>) {
  const errors: Record<string, string> = {};
  for (const slide of slides) {
    for (const [field, value] of Object.entries(slide)) {
      const key = `${slide.id}.${field}`;
      if (STRING_FIELDS.has(field)) {
        if (typeof value !== "string" || value.length > MAX_TEXT)
          errors[key] = `Must be text of at most ${MAX_TEXT} characters.`;
      } else if (COUNT_FIELDS.has(field)) {
        if (
          value !== null &&
          !(Number.isSafeInteger(value) && (value as number) >= 0)
        )
          errors[key] = "Must be a non-negative integer or empty.";
      } else if (field === "hidden" && typeof value !== "boolean") {
        errors[key] = "Must be true or false.";
      } else if (
        field === "overriddenFields" &&
        !(
          Array.isArray(value) &&
          value.length <= 20 &&
          value.every((item) => typeof item === "string" && item.length <= 40)
        )
      ) {
        errors[key] = "Must be a list of field names.";
      }
    }
  }
  return errors;
}

function readSlides(body: Record<string, unknown>): Array<WrapSlide> {
  const { slides } = body;
  if (
    !Array.isArray(slides) ||
    slides.length > 20 ||
    !slides.every(
      (slide) =>
        typeof slide === "object" &&
        slide !== null &&
        typeof (slide as WrapSlide).id === "string" &&
        typeof (slide as WrapSlide).type === "string",
    )
  )
    throw new WrapRequestError("VALIDATION_ERROR", 400, {
      slides: "Expected a list of slides.",
    });
  const list = (slides as Array<WrapSlide>).map((slide) =>
    "photos" in slide
      ? ({ ...slide, photos: sanitizeWrapPhotos(slide.photos) } as WrapSlide)
      : slide,
  );
  const errors = { ...checkSlideFields(list), ...validateAdminSlides(list) };
  if (Object.keys(errors).length > 0)
    throw new WrapRequestError("VALIDATION_ERROR", 400, errors);
  return list;
}

export async function updateSnapshot(
  { database }: Context,
  request: NextRequest,
  snapshotId: string,
): Promise<WrapSnapshot> {
  const snapshot = await loadSnapshot(database, snapshotId);
  if (snapshot.status !== "draft") throw new WrapRequestError("CONFLICT", 409);
  const edited = readSlides(await readJsonObject(request));

  const { data, error } = await database
    .from("wrap_snapshots")
    .select("id,slides")
    .eq("house_id", snapshot.house_id)
    .eq("version", snapshot.version)
    .eq("status", "draft");
  if (error) throw new Error("Could not load Wrap drafts");

  const rows = (data as Array<{ id: string; slides: unknown }>).map((row) => ({
    id: row.id,
    slides: applyHouseEdits(
      Array.isArray(row.slides) ? (row.slides as Array<WrapSlide>) : [],
      edited,
    ),
  }));
  const { error: rpcError } = await database.rpc("update_wrap_drafts", {
    p_house_id: snapshot.house_id,
    p_version: snapshot.version,
    p_rows: rows,
  });
  if (rpcError) throw rpcFailure(rpcError);

  const { data: updated, error: readError } = await database
    .from("wrap_snapshots")
    .select(`${SNAPSHOT_META},slides`)
    .eq("id", snapshot.id)
    .single();
  if (readError) throw new Error("Could not reload Wrap draft");
  return toSnapshot(updated as SnapshotRow);
}

export async function publishSnapshot(
  { database, adminId }: Context,
  snapshotId: string,
): Promise<WrapSnapshot> {
  const snapshot = await loadSnapshot(database, snapshotId);
  const { error } = await database.rpc("publish_wrap_version", {
    p_house_id: snapshot.house_id,
    p_version: snapshot.version,
    p_admin_id: adminId,
  });
  if (error) throw rpcFailure(error);
  return representativeOf(database, snapshot.house_id, "published");
}

export async function unpublishSnapshot(
  { database }: Context,
  snapshotId: string,
): Promise<WrapSnapshot> {
  const snapshot = await loadSnapshot(database, snapshotId);
  const { error } = await database.rpc("unpublish_wrap_version", {
    p_house_id: snapshot.house_id,
    p_version: snapshot.version,
  });
  if (error) throw rpcFailure(error);
  return representativeOf(database, snapshot.house_id, "draft");
}

export async function updateSettings(
  { database }: Context,
  request: NextRequest,
): Promise<AdminWrapSettings> {
  const body = await readJsonObject(request);
  const { isOpen, opensAt } = body;
  const errors: Record<string, string> = {};
  if (typeof isOpen !== "boolean") errors.isOpen = "Must be true or false.";
  if (
    opensAt !== null &&
    !(typeof opensAt === "string" && Number.isFinite(Date.parse(opensAt)))
  )
    errors.opensAt = "Must be a date-time or empty.";
  if (Object.keys(errors).length > 0)
    throw new WrapRequestError("VALIDATION_ERROR", 400, errors);

  const { data, error } = await database
    .from("wrap_settings")
    .update({
      is_open: isOpen,
      opens_at:
        opensAt === null ? null : new Date(opensAt as string).toISOString(),
    })
    .eq("id", 1)
    .select("is_open,opens_at")
    .single();
  if (error) throw new Error("Could not save Wrap settings");
  return { isOpen: data.is_open, opensAt: data.opens_at };
}
