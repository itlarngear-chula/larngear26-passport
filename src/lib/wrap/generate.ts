import { validateAdminSlides } from "@/components/wrap/admin/wrap-admin-validation";
import { WRAP_PLACEHOLDERS } from "@/config/wrap-placeholders";
import { authDatabase } from "@/lib/auth/session";
import type {
  KnownWrapSlide,
  WrapLeaderboardEntry,
  WrapSnapshot,
} from "@/types/wrap";
import { readWrapNumbers } from "./live-numbers";

interface WrapStats {
  house_name: string;
  game_points: number | null;
  message_count: number;
  camp_days: number | null;
  badgeCount: number | null;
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
  // Read before any existing drafts are replaced, so a failure keeps them.
  const houses = (await readWrapNumbers(database)).filter(
    (house) => houseId === null || house.houseId === houseId,
  );
  if (houses.length === 0) return [];

  const drafts = houses.map((house) => ({
    house_id: house.houseId,
    slides: buildWrapDraftSlides(
      {
        house_name: house.houseName,
        game_points: house.points,
        message_count: house.messages,
        camp_days: house.days,
        badgeCount: house.badges,
      },
      house.leaderboard,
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
