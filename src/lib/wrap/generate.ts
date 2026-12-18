import { validateAdminSlides } from "@/components/wrap/admin/wrap-admin-validation";
import { authDatabase } from "@/lib/auth/session";
import type { KnownWrapSlide, WrapSnapshot } from "@/types/wrap";

interface WrapHouseStats {
  house_id: string;
  house_name: string;
  waste_sorting_points: number | null;
  message_count: number;
}

interface WrapStats extends WrapHouseStats {
  badgeCount: number | null;
  wordlePoints: number | null;
}

export function buildWrapDraftSlides(stats: WrapStats): Array<KnownWrapSlide> {
  const points =
    stats.waste_sorting_points === null || stats.wordlePoints === null
      ? null
      : stats.waste_sorting_points + stats.wordlePoints;

  const slides: Array<KnownWrapSlide> = [
    { id: "cover", type: "cover", title: "LARNGEAR 26 WRAP" },
    {
      id: "camp-intro",
      type: "camp_intro",
      days: 4,
      houseName: stats.house_name,
    },
    { id: "badges", type: "badges", count: stats.badgeCount },
    { id: "game-score", type: "game_score", points },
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
      text: "ขอบคุณน้อง ๆ ที่มาสร้างความทรงจำด้วยกัน",
      signoff: `จากพี่ ๆ บ้าน${stats.house_name}`,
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

  const drafts = stats.map((house) => ({
    house_id: house.house_id,
    slides: buildWrapDraftSlides({
      ...house,
      badgeCount: badgesByHouse.get(house.house_id) ?? null,
      // The Wordle source is still pending.
      wordlePoints: null,
    }),
  }));
  const { data: saved, error: saveError } = await database.rpc(
    "save_wrap_drafts",
    {
      p_drafts: drafts,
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
