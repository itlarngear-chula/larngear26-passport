import { authDatabase } from "@/lib/auth/session";
import type {
  AdminHouseWrapDetail,
  AdminListWrapResponse,
  WrapHouseSummary,
  WrapSlide,
  WrapSnapshot,
} from "@/types/wrap";
import { getWrapNumbers } from "./live-numbers";

const HOUSE_COLUMNS = "id,name,color,theme_key";
const SNAPSHOT_SUMMARY_COLUMNS =
  "id,house_id,version,status,generated_at,updated_at,published_at,published_by";
const SNAPSHOT_COLUMNS = `${SNAPSHOT_SUMMARY_COLUMNS},slides`;

function mapHouse(row: {
  id: string;
  name: string;
  color: string | null;
  theme_key: string | null;
}): WrapHouseSummary {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    themeKey: row.theme_key,
  };
}

export function mapSnapshot(row: {
  id: string;
  house_id: string;
  version: number;
  status: WrapSnapshot["status"];
  slides: Array<WrapSlide>;
  generated_at: string;
  updated_at: string;
  published_at: string | null;
  published_by: string | null;
}): WrapSnapshot {
  return {
    id: row.id,
    houseId: row.house_id,
    version: row.version,
    status: row.status,
    slides: row.slides,
    generatedAt: row.generated_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
    publishedBy: row.published_by,
  };
}

export async function fetchAdminWrapList(
  database = authDatabase(),
): Promise<AdminListWrapResponse> {
  const [settings, houses, drafts, published] = await Promise.all([
    database
      .from("wrap_settings")
      .select("is_open,opens_at")
      .eq("id", 1)
      .single(),
    database.from("houses").select(HOUSE_COLUMNS).order("name").order("id"),
    database
      .from("wrap_snapshots")
      .select("id,house_id,version,updated_at,generated_at")
      .eq("status", "draft")
      .order("version"),
    database
      .from("wrap_snapshots")
      .select("id,house_id,version,published_at,published_by")
      .eq("status", "published"),
  ]);

  if (settings.error || houses.error || drafts.error || published.error) {
    throw new Error("Could not load Admin Wrap list");
  }

  const draftsByHouse = new Map(drafts.data.map((row) => [row.house_id, row]));
  const publishedByHouse = new Map(
    published.data.map((row) => [row.house_id, row]),
  );

  return {
    settings: {
      isOpen: settings.data.is_open,
      opensAt: settings.data.opens_at,
    },
    houses: houses.data.map((house) => {
      const draft = draftsByHouse.get(house.id);
      const current = publishedByHouse.get(house.id);
      return {
        house: mapHouse(house),
        draftSnapshot: draft
          ? {
              id: draft.id,
              version: draft.version,
              updatedAt: draft.updated_at,
              generatedAt: draft.generated_at,
            }
          : null,
        publishedSnapshot: current
          ? {
              id: current.id,
              version: current.version,
              publishedAt: current.published_at,
              publishedBy: current.published_by,
            }
          : null,
      };
    }),
  };
}

export async function fetchAdminHouseWrap(
  houseId: string,
  database = authDatabase(),
): Promise<AdminHouseWrapDetail | null> {
  const [house, draft, published, numbers] = await Promise.all([
    database
      .from("houses")
      .select(HOUSE_COLUMNS)
      .eq("id", houseId)
      .maybeSingle(),
    database
      .from("wrap_snapshots")
      .select(SNAPSHOT_COLUMNS)
      .eq("house_id", houseId)
      .eq("status", "draft")
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle(),
    database
      .from("wrap_snapshots")
      .select(SNAPSHOT_COLUMNS)
      .eq("house_id", houseId)
      .eq("status", "published")
      .maybeSingle(),
    getWrapNumbers(houseId, database),
  ]);

  if (house.error || draft.error || published.error) {
    throw new Error("Could not load Admin Wrap house detail");
  }
  if (!house.data) return null;

  return {
    house: mapHouse(house.data),
    draft: draft.data ? mapSnapshot(draft.data) : null,
    published: published.data ? mapSnapshot(published.data) : null,
    numbers,
  };
}
