import { authDatabase } from "@/lib/auth/session";
import type { MyWrapResponse, WrapSlide, WrapSnapshot } from "@/types/wrap";
import { getWrapNumbers } from "./live-numbers";
import { applyWrapNumbers } from "./numbers";

const SNAPSHOT_CACHE_TTL_MS = 30_000;
const snapshotCache = new Map<
  string,
  { snapshot: WrapSnapshot; expiresAt: number }
>();

async function fetchPublishedSnapshot(
  houseId: string,
  database: ReturnType<typeof authDatabase>,
): Promise<WrapSnapshot | null> {
  // Check the current publication before using cached slide data.
  const { data: published, error } = await database
    .from("wrap_snapshots")
    .select("id,version,generated_at,updated_at,published_at")
    .eq("house_id", houseId)
    .eq("status", "published")
    .maybeSingle();

  if (error) throw new Error("Could not load Wrap publication");
  if (!published) {
    snapshotCache.delete(houseId);
    return null;
  }

  const cached = snapshotCache.get(houseId);
  if (
    cached &&
    cached.expiresAt > Date.now() &&
    cached.snapshot.id === published.id &&
    cached.snapshot.updatedAt === published.updated_at
  ) {
    return cached.snapshot;
  }

  const { data, error: slidesError } = await database
    .from("wrap_snapshots")
    .select("slides")
    .eq("house_id", houseId)
    .eq("id", published.id)
    .eq("status", "published")
    .eq("updated_at", published.updated_at)
    .maybeSingle();

  if (slidesError) throw new Error("Could not load published Wrap slides");
  if (!data) return null;

  const snapshot: WrapSnapshot = {
    id: published.id,
    houseId,
    version: published.version,
    status: "published",
    slides: data.slides as Array<WrapSlide>,
    generatedAt: published.generated_at,
    updatedAt: published.updated_at,
    publishedAt: published.published_at,
    publishedBy: null,
  };

  snapshotCache.set(houseId, {
    snapshot,
    expiresAt: Date.now() + SNAPSHOT_CACHE_TTL_MS,
  });
  return snapshot;
}

export async function fetchMyWrap(
  houseId: string | null,
  database = authDatabase(),
): Promise<MyWrapResponse> {
  const { data: settings, error } = await database
    .from("wrap_settings")
    .select("is_open,opens_at")
    .eq("id", 1)
    .single();

  if (error) throw new Error("Could not load Wrap settings");

  const opensAt = settings.opens_at;
  const isOpen =
    settings.is_open && (opensAt === null || Date.parse(opensAt) <= Date.now());

  const response = { isOpen, opensAt, snapshot: null };
  if (!houseId) {
    return {
      ...response,
      status: isOpen ? "no_house" : "not_open",
      house: null,
    };
  }

  const { data: house, error: houseError } = await database
    .from("houses")
    .select("id,name,color,theme_key")
    .eq("id", houseId)
    .single();

  if (houseError) throw new Error("Could not load Wrap house");

  const houseSummary = {
    id: house.id,
    name: house.name,
    color: house.color,
    themeKey: house.theme_key,
  };
  if (!isOpen) return { ...response, status: "not_open", house: houseSummary };

  const published = await fetchPublishedSnapshot(houseId, database);
  if (!published) {
    return { ...response, status: "not_published", house: houseSummary };
  }
  const numbers = await getWrapNumbers(houseId, database);
  return {
    ...response,
    status: "ready",
    house: houseSummary,
    snapshot: {
      ...published,
      slides: applyWrapNumbers(published.slides, numbers),
    },
  };
}
