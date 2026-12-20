import type { WrapMemoryPhoto, WrapSlide } from "@/types/wrap";

/** Length of the camp in days ("4 วัน"). */
export const WRAP_CAMP_DAYS = 4;

/** Gear sources that count as mini-game points (Wordle and waste sorting). */
export const WRAP_MINI_GAME_SOURCES = [
  "wordle_daily",
  "wordle_bonus",
  "waste_sorting",
] as const;

/**
 * Stable slide ids. Admin edits are matched to every camper's draft by id, so
 * these must not change between generations.
 */
export const WRAP_SLIDE_IDS = {
  cover: "cover",
  campIntro: "camp-intro",
  badges: "badges",
  passport: "passport",
  gameScore: "game-score",
  leaderboard: "leaderboard",
  memories: "memories",
  houseMessages: "house-messages",
  staffLetter: "staff-letter",
  closing: "closing",
} as const;

export const DEFAULT_STAFF_LETTER =
  "“ขอบคุณน้อง ๆ ทุกคนที่ตั้งใจทำกิจกรรม และสร้างเสียงหัวเราะให้บ้านของเรา\nพี่ดีใจนะที่ได้รู้จักทุกคน และหวังว่าค่ายนี้จะเป็นอีกหนึ่งความทรงจำดี ๆ ของน้อง ๆ นะ”";

export interface WrapHouseFacts {
  id: string;
  name: string;
  /** Gear points earned from mini-games. */
  miniGamePoints: number;
  /**
   * Gear acquired, for the leaderboard: all earned gear with corrections,
   * plus positive manual adjustments. Manual deductions are ignored.
   */
  totalGear: number;
  /** Badges collected by everyone in the house. */
  badgeCount: number;
  /** Letters on the house Christmas tree. */
  messageCount: number;
}

export interface WrapHouseContent {
  letterText: string;
  letterSignoff: string;
  photos: Array<WrapMemoryPhoto>;
}

export interface WrapBooth {
  id: string;
  number: number;
  abbreviation: string;
  badgeImage: string | null;
}

export interface CamperWrapInput {
  house: WrapHouseFacts;
  /** Every house, for the leaderboard. */
  houses: ReadonlyArray<WrapHouseFacts>;
  content: WrapHouseContent | null;
  /** Passport booths, any order. */
  booths: ReadonlyArray<WrapBooth>;
  /** Booths this camper has scanned. */
  earnedBoothIds: ReadonlySet<string>;
}

/** Photo slots on the memories slide. */
export const WRAP_MEMORY_PHOTO_COUNT = 6;

/** Keeps up to 6 well-formed photos with a caption. */
export function sanitizeWrapPhotos(value: unknown): Array<WrapMemoryPhoto> {
  if (!Array.isArray(value)) return [];
  const photos: Array<WrapMemoryPhoto> = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const { imageUrl, caption } = item as Record<string, unknown>;
    if (typeof caption !== "string" || !caption.trim()) continue;
    photos.push({
      caption: caption.trim(),
      imageUrl:
        typeof imageUrl === "string" && imageUrl.trim()
          ? imageUrl.trim()
          : null,
    });
    if (photos.length === WRAP_MEMORY_PHOTO_COUNT) break;
  }
  return photos;
}

/** Builds one camper's Wrap from their own badges and their house's data. */
export function buildCamperWrapSlides(
  input: CamperWrapInput,
): Array<WrapSlide> {
  const { house, houses, content, booths, earnedBoothIds } = input;
  const letterText = content?.letterText.trim() || DEFAULT_STAFF_LETTER;
  const signoff =
    content?.letterSignoff.trim() || `— จากพี่ ๆ บ้าน${house.name}`;

  return [
    {
      id: WRAP_SLIDE_IDS.cover,
      type: "cover",
      title: "LARNGEAR 26 WRAP",
      swipeHint: "ปัดขึ้นเพื่อย้อนดูเรื่องราวของเรา",
    },
    {
      id: WRAP_SLIDE_IDS.campIntro,
      type: "camp_intro",
      days: WRAP_CAMP_DAYS,
      houseName: house.name,
      headline: "จากคนที่ ไม่เคยรู้จักกัน",
      subline: "สู่เรื่องราวที่เรา ได้สร้างขึ้นด้วยกัน",
    },
    {
      id: WRAP_SLIDE_IDS.badges,
      type: "badges",
      count: house.badgeCount,
      headline: "สุดยอดนักล่าเหรียญ!!!",
      subline: "ตลอด 4 วันที่ผ่านมา บ้านเราคือ…",
    },
    {
      id: WRAP_SLIDE_IDS.passport,
      type: "passport",
      title: "My Passport",
      stamps: [...booths]
        .sort((a, b) => a.number - b.number)
        .map((booth) => ({
          label: booth.abbreviation,
          imageUrl: booth.badgeImage,
          earned: earnedBoothIds.has(booth.id),
        })),
    },
    {
      id: WRAP_SLIDE_IDS.gameScore,
      type: "game_score",
      points: house.miniGamePoints,
      headline: "ยามศึกเราร่วมรบ",
      subline: "โอโห สุดยอดดดด!",
    },
    {
      id: WRAP_SLIDE_IDS.leaderboard,
      type: "leaderboard",
      title: "Leaderboard",
      entries: houses.map((other) => ({
        houseId: other.id,
        houseName: other.name,
        points: other.totalGear,
        isMine: other.id === house.id,
      })),
    },
    {
      id: WRAP_SLIDE_IDS.memories,
      type: "memories",
      headline: "ความทรงจำของบ้านเรา",
      subline: "บางช่วงเวลาที่พี่ ๆ แอบเก็บไว้",
      photos: content?.photos ?? [],
    },
    {
      id: WRAP_SLIDE_IDS.houseMessages,
      type: "house_messages",
      count: house.messageCount,
      label: "จดหมาย\nที่ฝากไว้",
      unit: "ฉบับ",
    },
    {
      id: WRAP_SLIDE_IDS.staffLetter,
      type: "staff_letter",
      teaser: "ระหว่างที่น้องเขียน\nพี่ก็แอบเขียน\nถึงน้องอยู่เหมือนกัน...",
      tapHint: "แตะเพื่อเปิดอ่านจดหมาย",
      text: letterText,
      signoff,
    },
    {
      id: WRAP_SLIDE_IDS.closing,
      type: "closing",
      title: "จากดาวคนละดวง",
      subtitle: "สู่กลุ่มดาวเดียวกัน",
      message: "ขอบคุณที่มาเป็นส่วนหนึ่ง ของเรื่องราวของเรา",
    },
  ];
}

/**
 * Slide fields an admin may edit for a whole house. Personal data (the
 * passport stamps) and the leaderboard stay as generated for each camper.
 */
const HOUSE_EDITABLE_FIELDS: Readonly<Record<string, ReadonlyArray<string>>> = {
  cover: ["title", "swipeHint", "hidden"],
  camp_intro: ["days", "houseName", "headline", "subline", "hidden"],
  badges: ["count", "headline", "subline", "percentAbove", "hidden"],
  passport: ["title", "hidden"],
  game_score: ["points", "headline", "subline", "hidden"],
  leaderboard: ["title", "hidden"],
  memories: ["headline", "subline", "photos", "hidden"],
  house_messages: ["count", "label", "unit", "hidden"],
  staff_letter: ["teaser", "tapHint", "text", "signoff", "hidden"],
  closing: ["title", "subtitle", "message", "hidden"],
};

/**
 * Applies an admin's edited house slides to one camper's draft: editable
 * fields are copied by slide id, everything personal is kept.
 */
export function applyHouseEdits(
  camperSlides: ReadonlyArray<WrapSlide>,
  editedSlides: ReadonlyArray<WrapSlide>,
): Array<WrapSlide> {
  const edits = new Map(editedSlides.map((slide) => [slide.id, slide]));
  return camperSlides.map((slide) => {
    const edit = edits.get(slide.id) as Record<string, unknown> | undefined;
    if (!edit || edit.type !== slide.type) return slide;
    const fields = HOUSE_EDITABLE_FIELDS[slide.type] ?? [];
    const next: Record<string, unknown> = { ...slide };
    for (const field of fields) {
      if (field in edit) next[field] = edit[field];
      else if (field === "hidden") delete next.hidden;
    }
    if (Array.isArray(edit.overriddenFields)) {
      next.overriddenFields = edit.overriddenFields;
    }
    return next as WrapSlide;
  });
}
