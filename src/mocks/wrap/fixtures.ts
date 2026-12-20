import type {
  AdminHouseWrapDetail,
  AdminWrapSettings,
  HouseTheme,
  MyWrapResponse,
  WrapHouseSummary,
  WrapSlide,
  WrapSnapshot,
} from "@/types/wrap";

export const MOCK_WRAP_HOUSES: ReadonlyArray<WrapHouseSummary> = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "บาซิล",
    color: "#009440",
    themeKey: "basil",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "บาซูก้า",
    color: "#FE2510",
    themeKey: "bazooka",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "บาหมี่",
    color: "#FFCC33",
    themeKey: "bamee",
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    name: "บานาน่า",
    color: "#FFFF66",
    themeKey: "banana",
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    name: "บาบิโลน",
    color: "#27548A",
    themeKey: "babylon",
  },
  {
    id: "00000000-0000-4000-8000-000000000006",
    name: "บาเทนเดอร์",
    color: "#B22222",
    themeKey: "bartender",
  },
  {
    id: "00000000-0000-4000-8000-000000000007",
    name: "บารูเก้",
    color: "#33CCFF",
    themeKey: "baroque",
  },
  {
    id: "00000000-0000-4000-8000-000000000008",
    name: "บาบูน",
    color: "#FCCDEB",
    themeKey: "baboon",
  },
];

const HOUSE_THEME_BASE = {
  background: "#081738",
  surface: "#132965",
  text: "#FEFFED",
  accentSecondary: "#DBBCF5",
  gradientTo: "#DBBCF5",
} as const;

// High-contrast Wrap accent tints derived from each house's official color so
// text, progress bars, and highlights never blend into the #292d60 navy canvas.
const BASIL_THEME: HouseTheme = {
  ...HOUSE_THEME_BASE,
  key: "basil",
  houseName: "บาซิล",
  accentPrimary: "#5CE094",
  gradientFrom: "#5CE094",
};

const BAZOOKA_THEME: HouseTheme = {
  ...HOUSE_THEME_BASE,
  key: "bazooka",
  houseName: "บาซูก้า",
  accentPrimary: "#FF7A70",
  gradientFrom: "#FF7A70",
};

const BAMEE_THEME: HouseTheme = {
  ...HOUSE_THEME_BASE,
  key: "bamee",
  houseName: "บาหมี่",
  accentPrimary: "#FFD666",
  gradientFrom: "#FFD666",
};

const BANANA_THEME: HouseTheme = {
  ...HOUSE_THEME_BASE,
  key: "banana",
  houseName: "บานาน่า",
  accentPrimary: "#FFF58A",
  gradientFrom: "#FFF58A",
};

const BABYLON_THEME: HouseTheme = {
  ...HOUSE_THEME_BASE,
  key: "babylon",
  houseName: "บาบิโลน",
  accentPrimary: "#7DBBFF",
  gradientFrom: "#7DBBFF",
};

const BARTENDER_THEME: HouseTheme = {
  ...HOUSE_THEME_BASE,
  key: "bartender",
  houseName: "บาเทนเดอร์",
  accentPrimary: "#FF7892",
  gradientFrom: "#FF7892",
};

const BAROQUE_THEME: HouseTheme = {
  ...HOUSE_THEME_BASE,
  key: "baroque",
  houseName: "บารูเก้",
  accentPrimary: "#7BE0FF",
  gradientFrom: "#7BE0FF",
};

const BABOON_THEME: HouseTheme = {
  ...HOUSE_THEME_BASE,
  key: "baboon",
  houseName: "บาบูน",
  accentPrimary: "#FCCDEB",
  gradientFrom: "#FCCDEB",
};

export const WRAP_HOUSE_THEMES: Readonly<Record<string, HouseTheme>> = {
  basil: BASIL_THEME,
  bazooka: BAZOOKA_THEME,
  bamee: BAMEE_THEME,
  banana: BANANA_THEME,
  babylon: BABYLON_THEME,
  bartender: BARTENDER_THEME,
  baroque: BAROQUE_THEME,
  baboon: BABOON_THEME,
  "house-1": BASIL_THEME,
  "house-2": BAZOOKA_THEME,
  "house-3": BAMEE_THEME,
  "house-4": BANANA_THEME,
  "house-5": BABYLON_THEME,
  "house-6": BARTENDER_THEME,
  "house-7": BAROQUE_THEME,
  "house-8": BABOON_THEME,
};

export function resolveWrapHouseTheme(
  themeKey: string | null | undefined,
  houseName?: string,
): HouseTheme {
  const normalized = themeKey?.trim().toLowerCase() ?? "";
  const base = WRAP_HOUSE_THEMES[normalized] ?? WRAP_HOUSE_THEMES.basil;
  return houseName ? { ...base, houseName } : base;
}

const HOUSE_STATS_SEED: ReadonlyArray<{
  badges: number;
  points: number;
  messages: number;
}> = [
  // House 1 (Basil) & House 8 (Baboon) match exact Figma values
  { badges: 56, points: 7890, messages: 128 },
  { badges: 48, points: 6420, messages: 95 },
  { badges: 51, points: 7150, messages: 112 },
  { badges: 44, points: 5980, messages: 89 },
  { badges: 59, points: 8120, messages: 134 },
  { badges: 53, points: 6890, messages: 106 },
  { badges: 60, points: 7540, messages: 121 },
  { badges: 62, points: 7890, messages: 141 },
];

/** The 18 passport stamps (one per department) shown on the "My Passport" slide. */
const PASSPORT_STAMP_LABELS: ReadonlyArray<string> = [
  "NANO",
  "CP&CEDT",
  "CE",
  "ICE",
  "IE",
  "Semi",
  "SV",
  "GE",
  "PE",
  "ME&AE",
  "Metal",
  "ADME",
  "Aero",
  "NE",
  "Che&ChPE",
  "Envi",
  "ROBOT",
  "EE",
];

const MOCK_EARNED_STAMPS = 14;

const DEFAULT_STAFF_LETTER_TEXT =
  "“ขอบคุณน้อง ๆ ทุกคนที่ตั้งใจทำกิจกรรม และสร้างเสียงหัวเราะให้บ้านของเรา\nพี่ดีใจนะที่ได้รู้จักทุกคน และหวังว่าค่ายนี้จะเป็นอีกหนึ่งความทรงจำดี ๆ ของน้อง ๆ นะ”";

export function createMockHouseSlides(
  house: WrapHouseSummary,
  houseIndex: number,
): Array<WrapSlide> {
  const stats = HOUSE_STATS_SEED[houseIndex] ?? HOUSE_STATS_SEED[0];
  return [
    {
      id: `slide-${houseIndex + 1}-cover`,
      type: "cover",
      title: "LARNGEAR 26 WRAP",
      swipeHint: "ปัดขึ้นเพื่อย้อนดูเรื่องราวของเรา",
    },
    {
      id: `slide-${houseIndex + 1}-camp-intro`,
      type: "camp_intro",
      days: 4,
      houseName: house.name,
      headline: "จากคนที่ ไม่เคยรู้จักกัน",
      subline: "สู่เรื่องราวที่เรา ได้สร้างขึ้นด้วยกัน",
    },
    {
      id: `slide-${houseIndex + 1}-badges`,
      type: "badges",
      count: stats.badges,
      headline: "สุดยอดนักล่าเหรียญ!!!",
      subline: "ตลอด 4 วันที่ผ่านมา บ้านเราคือ…",
    },
    {
      id: `slide-${houseIndex + 1}-passport`,
      type: "passport",
      title: "My Passport",
      stamps: PASSPORT_STAMP_LABELS.map((label, index) => ({
        label,
        imageUrl: null,
        earned: index < MOCK_EARNED_STAMPS,
      })),
    },
    {
      id: `slide-${houseIndex + 1}-game-score`,
      type: "game_score",
      points: stats.points,
      headline: "ยามศึกเราร่วมรบ",
      subline: "โอโห สุดยอดดดด!",
    },
    {
      id: `slide-${houseIndex + 1}-leaderboard`,
      type: "leaderboard",
      title: "Leaderboard",
      entries: MOCK_WRAP_HOUSES.map((other, otherIndex) => ({
        houseId: other.id,
        houseName: other.name,
        points: HOUSE_STATS_SEED[otherIndex]?.points ?? 0,
        isMine: other.id === house.id,
      })),
    },
    {
      id: `slide-${houseIndex + 1}-memories`,
      type: "memories",
      headline: "ความทรงจำของบ้านเรา",
      subline: "บางช่วงเวลาที่พี่ ๆ แอบเก็บไว้",
      // Placeholders until photos can be added from the admin page.
      photos: [],
    },
    {
      id: `slide-${houseIndex + 1}-house-messages`,
      type: "house_messages",
      count: stats.messages,
      label: "จดหมาย\nที่ฝากไว้",
      unit: "ฉบับ",
    },
    {
      id: `slide-${houseIndex + 1}-staff-letter`,
      type: "staff_letter",
      teaser: "ระหว่างที่น้องเขียน\nพี่ก็แอบเขียน\nถึงน้องอยู่เหมือนกัน...",
      tapHint: "แตะเพื่อเปิดอ่านจดหมาย",
      text: DEFAULT_STAFF_LETTER_TEXT,
      signoff: `— จากพี่ ๆ บ้าน${house.name}`,
    },
    {
      id: `slide-${houseIndex + 1}-closing`,
      type: "closing",
      title: "จากดาวคนละดวง",
      subtitle: "สู่กลุ่มดาวเดียวกัน",
      message: "ขอบคุณที่มาเป็นส่วนหนึ่ง ของเรื่องราวของเรา",
    },
  ];
}

export function createMockHouseSnapshot(
  house: WrapHouseSummary,
  houseIndex: number,
  status: "draft" | "published" = "published",
  version = 1,
): WrapSnapshot {
  const now = "2026-12-20T10:00:00.000Z";
  return {
    id: `20000000-0000-4000-8000-${String(houseIndex + 1).padStart(12, "0")}`,
    houseId: house.id,
    version,
    status,
    slides: createMockHouseSlides(house, houseIndex),
    generatedAt: now,
    updatedAt: now,
    publishedAt: status === "published" ? now : null,
    publishedBy:
      status === "published" ? "44444444-4444-4444-8444-444444444444" : null,
  };
}

/**
 * Fixture covering missing-data edge cases:
 * - `badges` count = `null` (must be skipped)
 * - `game_score` points = `0` (must be displayed as 0)
 * - `house_messages` count = `null` (must be skipped)
 * - `staff_letter` marked `hidden: true` (must be skipped)
 * - an unknown future slide type (must be safely skipped)
 */
export const MOCK_MISSING_DATA_SNAPSHOT: WrapSnapshot = {
  id: "20000000-0000-4000-8000-000000000099",
  houseId: MOCK_WRAP_HOUSES[0].id,
  version: 1,
  status: "published",
  generatedAt: "2026-12-20T10:00:00.000Z",
  updatedAt: "2026-12-20T10:00:00.000Z",
  publishedAt: "2026-12-20T10:00:00.000Z",
  publishedBy: "44444444-4444-4444-8444-444444444444",
  slides: [
    {
      id: "missing-cover",
      type: "cover",
      title: "LARNGEAR 26 WRAP",
      swipeHint: "ปัดขึ้นเพื่อย้อนดูเรื่องราวของเรา",
    },
    {
      id: "missing-badges-null",
      type: "badges",
      count: null,
    },
    {
      id: "missing-game-zero",
      type: "game_score",
      points: 0,
      headline: "ยามศึกเราร่วมรบ",
      subline: "เริ่มต้นนับหนึ่งด้วยกัน!",
    },
    {
      id: "missing-messages-null",
      type: "house_messages",
      count: null,
    },
    {
      id: "missing-hidden-letter",
      type: "staff_letter",
      hidden: true,
      text: "Hidden letter",
      signoff: "Hidden",
    },
    {
      id: "missing-unknown-future",
      type: "future_hologram_v9",
      payload: { experimental: true },
    },
    {
      id: "missing-closing",
      type: "closing",
      title: "จากดาวคนละดวง",
      subtitle: "สู่กลุ่มดาวเดียวกัน",
    },
  ],
};

export const MOCK_CAMPER_WRAP_STATES: Readonly<
  Record<
    "ready" | "missing_data" | "not_open" | "not_published" | "no_house",
    MyWrapResponse
  >
> = {
  ready: {
    status: "ready",
    isOpen: true,
    opensAt: "2026-12-20T09:00:00.000Z",
    house: MOCK_WRAP_HOUSES[0],
    snapshot: createMockHouseSnapshot(MOCK_WRAP_HOUSES[0], 0, "published", 1),
  },
  missing_data: {
    status: "ready",
    isOpen: true,
    opensAt: "2026-12-20T09:00:00.000Z",
    house: MOCK_WRAP_HOUSES[0],
    snapshot: MOCK_MISSING_DATA_SNAPSHOT,
  },
  not_open: {
    status: "not_open",
    isOpen: false,
    opensAt: "2026-12-21T18:00:00.000Z",
    house: MOCK_WRAP_HOUSES[0],
    snapshot: null,
  },
  not_published: {
    status: "not_published",
    isOpen: true,
    opensAt: "2026-12-20T09:00:00.000Z",
    house: MOCK_WRAP_HOUSES[0],
    snapshot: null,
  },
  no_house: {
    status: "no_house",
    isOpen: true,
    opensAt: "2026-12-20T09:00:00.000Z",
    house: null,
    snapshot: null,
  },
};

export interface MockWrapAdminStore {
  settings: AdminWrapSettings;
  detailsByHouseId: Map<string, AdminHouseWrapDetail>;
}

export function createInitialMockAdminState(): MockWrapAdminStore {
  const detailsByHouseId = new Map<string, AdminHouseWrapDetail>();
  for (const [index, house] of MOCK_WRAP_HOUSES.entries()) {
    detailsByHouseId.set(house.id, {
      house,
      published:
        index < 5 || index === 7
          ? createMockHouseSnapshot(house, index, "published", 1)
          : null,
      draft:
        index === 5 ? createMockHouseSnapshot(house, index, "draft", 1) : null,
    });
  }

  return {
    settings: {
      isOpen: true,
      opensAt: "2026-12-20T09:00:00.000Z",
    },
    detailsByHouseId,
  };
}
