import { validateAdminSlides } from "@/components/wrap/admin/wrap-admin-validation";
import { WRAP_PLACEHOLDERS } from "@/config/wrap-placeholders";
import { authDatabase } from "@/lib/auth/session";
import type {
  KnownWrapSlide,
  WrapLeaderboardEntry,
  WrapSnapshot,
} from "@/types/wrap";

interface WrapHouseStats {
  house_id: string;
  house_name: string;
  game_points: number | null;
  message_count: number;
  camp_days: number | null;
}

interface WrapStats extends WrapHouseStats {
  badgeCount: number | null;
}

interface WrapGearTotal {
  house_id: string;
  house_name: string;
  house_theme_key: string | null;
  total_gear: number | string;
}

/** Every house's total Gear, highest first, marking the house being built. */
export function buildWrapLeaderboard(
  totals: ReadonlyArray<WrapGearTotal>,
  houseId: string,
): Array<WrapLeaderboardEntry> {
  return totals.map((total) => ({
    houseId: total.house_id,
    houseName: total.house_name,
    themeKey: total.house_theme_key,
    // bigint arrives as a number or, past 2^53, a string.
    points: Number(total.total_gear),
    isMine: total.house_id === houseId,
  }));
}

export function buildWrapDraftSlides(
  stats: WrapStats,
  leaderboard: Array<WrapLeaderboardEntry> = [],
): Array<KnownWrapSlide> {
  const slides: Array<KnownWrapSlide> = [
    { id: "cover", type: "cover", title: "LARNGEAR 26 WRAP" },
    {
      id: "camp-intro",
      type: "camp_intro",
      days: stats.camp_days ?? WRAP_PLACEHOLDERS.days,
      houseName: stats.house_name,
    },
    { id: "badges", type: "badges", count: stats.badgeCount },
    {
      id: "game-score",
      type: "game_score",
      points: stats.game_points,
    },
    // Every house's total Gear; an empty list hides the slide.
    {
      id: "leaderboard",
      type: "leaderboard",
      title: "Leaderboard",
      entries: leaderboard,
    },
    // Admins upload the photos and the Staff video in the Wrap editor.
    { id: "memories", type: "memories", photos: [] },
    {
      id: "house-messages",
      type: "house_messages",
      count: stats.message_count,
      label: "จดหมายที่ฝากไว้",
      unit: "ฉบับ",
    },
    {
      id: "staff-letter",
      type: "staff_letter",
      text: WRAP_PLACEHOLDERS.staffLetterText,
      signoff: `${WRAP_PLACEHOLDERS.staffLetterSignoffPrefix}${stats.house_name}`,
      videoUrl: null,
    },
    { id: "closing", type: "closing" },
  ];

  const errors = validateAdminSlides(slides);
  if (Object.keys(errors).length) {
    throw new Error(
      `Invalid generated Wrap slides: ${Object.values(errors).join(", ")}`,
    );
  }
  return slides;
}

interface SavedDraft {
  id: string;
  house_id: string;
  version: number;
  status: "draft";
  slides: Array<KnownWrapSlide>;
  generated_at: string;
  updated_at: string;
}

export async function generateWrapDrafts(
  houseId: string | null,
  adminId: string,
  database = authDatabase(),
): Promise<Array<WrapSnapshot>> {
  const { data, error } = await database.rpc("read_wrap_house_stats", {
    p_house_id: houseId,
  });
  if (error || !data) throw new Error("Could not read Wrap statistics");

  const stats = data as Array<WrapHouseStats>;
  if (stats.length === 0) return [];

  const { data: badgeTotals, error: badgeError } = await database
    .from("badge_house_totals")
    .select("house_id,unique_scans")
    .in(
      "house_id",
      stats.map((house) => house.house_id),
    );

  // IT-220 can be deployed separately. Other errors must stop generation
  // before any existing drafts are replaced.
  if (badgeError && !["PGRST205", "42P01"].includes(badgeError.code)) {
    throw new Error("Could not read Wrap badge totals", { cause: badgeError });
  }
  const badgesByHouse = new Map(
    (badgeTotals ?? []).map(({ house_id, unique_scans }) => [
      house_id,
      unique_scans,
    ]),
  );

  // All houses, even when generating one, so every leaderboard is complete.
  const { data: gearTotals, error: gearError } = await database.rpc(
    "read_wrap_gear_totals",
  );
  if (gearError || !gearTotals) {
    throw new Error("Could not read Wrap Gear totals", { cause: gearError });
  }

  const drafts = stats.map((house) => ({
    house_id: house.house_id,
    slides: buildWrapDraftSlides(
      {
        ...house,
        badgeCount: badgesByHouse.get(house.house_id) ?? null,
      },
      buildWrapLeaderboard(gearTotals as Array<WrapGearTotal>, house.house_id),
    ),
  }));
  const { data: saved, error: saveError } = await database.rpc(
    "generate_admin_wrap_drafts",
    {
      p_drafts: drafts,
      p_admin_id: adminId,
    },
  );
  if (saveError || !saved)
    throw new Error("Could not save generated Wrap drafts");

  return (saved as Array<SavedDraft>).map((draft) => ({
    id: draft.id,
    houseId: draft.house_id,
    version: draft.version,
    status: draft.status,
    slides: draft.slides,
    generatedAt: draft.generated_at,
    updatedAt: draft.updated_at,
    publishedAt: null,
    publishedBy: null,
  }));
}
