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
    color: "#FCACC9",
    themeKey: "basil",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "บาบูน",
    color: "#CBF4EC",
    themeKey: "baboon",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "บ้าน 3",
    color: "#FFD8AF",
    themeKey: "house-3",
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    name: "บ้าน 4",
    color: "#F9EB4C",
    themeKey: "house-4",
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    name: "บ้าน 5",
    color: "#B3CEE9",
    themeKey: "house-5",
  },
  {
    id: "00000000-0000-4000-8000-000000000006",
    name: "บ้าน 6",
    color: "#E27EB4",
    themeKey: "house-6",
  },
  {
    id: "00000000-0000-4000-8000-000000000007",
    name: "บ้าน 7",
    color: "#8EFDEA",
    themeKey: "house-7",
  },
  {
    id: "00000000-0000-4000-8000-000000000008",
    name: "บ้าน 8",
    color: "#FFA54A",
    themeKey: "house-8",
  },
];

export const WRAP_HOUSE_THEMES: Readonly<Record<string, HouseTheme>> = {
  basil: {
    key: "basil",
    houseName: "บาซิล",
    background: "#081738",
    surface: "#132965",
    text: "#FEFFED",
    accentPrimary: "#FCACC9",
    accentSecondary: "#DBBCF5",
    gradientFrom: "#FDD3EB",
    gradientTo: "#DBBCF5",
  },
  baboon: {
    key: "baboon",
    houseName: "บาบูน",
    background: "#081738",
    surface: "#132965",
    text: "#FEFFED",
    accentPrimary: "#CBF4EC",
    accentSecondary: "#DBBCF5",
    gradientFrom: "#CBF4EC",
    gradientTo: "#DBBCF5",
  },
  "house-1": {
    key: "house-1",
    houseName: "บาซิล",
    background: "#081738",
    surface: "#132965",
    text: "#FEFFED",
    accentPrimary: "#FCACC9",
    accentSecondary: "#DBBCF5",
    gradientFrom: "#FDD3EB",
    gradientTo: "#DBBCF5",
  },
  "house-2": {
    key: "house-2",
    houseName: "บาบูน",
    background: "#081738",
    surface: "#132965",
    text: "#FEFFED",
    accentPrimary: "#CBF4EC",
    accentSecondary: "#DBBCF5",
    gradientFrom: "#CBF4EC",
    gradientTo: "#DBBCF5",
  },
  "house-3": {
    key: "house-3",
    houseName: "บ้าน 3",
    background: "#081738",
    surface: "#132965",
    text: "#FEFFED",
    accentPrimary: "#FFD8AF",
    accentSecondary: "#DBBCF5",
    gradientFrom: "#FFD8AF",
    gradientTo: "#DBBCF5",
  },
  "house-4": {
    key: "house-4",
    houseName: "บ้าน 4",
    background: "#081738",
    surface: "#132965",
    text: "#FEFFED",
    accentPrimary: "#F9EB4C",
    accentSecondary: "#DBBCF5",
    gradientFrom: "#F9EB4C",
    gradientTo: "#DBBCF5",
  },
  "house-5": {
    key: "house-5",
    houseName: "บ้าน 5",
    background: "#081738",
    surface: "#132965",
    text: "#FEFFED",
    accentPrimary: "#B3CEE9",
    accentSecondary: "#DBBCF5",
    gradientFrom: "#B3CEE9",
    gradientTo: "#DBBCF5",
  },
  "house-6": {
    key: "house-6",
    houseName: "บ้าน 6",
    background: "#081738",
    surface: "#132965",
    text: "#FEFFED",
    accentPrimary: "#E27EB4",
    accentSecondary: "#DBBCF5",
    gradientFrom: "#E27EB4",
    gradientTo: "#DBBCF5",
  },
  "house-7": {
    key: "house-7",
    houseName: "บ้าน 7",
    background: "#081738",
    surface: "#132965",
    text: "#FEFFED",
    accentPrimary: "#8EFDEA",
    accentSecondary: "#DBBCF5",
    gradientFrom: "#8EFDEA",
    gradientTo: "#DBBCF5",
  },
  "house-8": {
    key: "house-8",
    houseName: "บ้าน 8",
    background: "#081738",
    surface: "#132965",
    text: "#FEFFED",
    accentPrimary: "#FFA54A",
    accentSecondary: "#DBBCF5",
    gradientFrom: "#FFA54A",
    gradientTo: "#DBBCF5",
  },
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
  // Basil & Baboon match exact Figma values
  { badges: 56, points: 7890, messages: 128 },
  { badges: 62, points: 7890, messages: 141 },
  { badges: 48, points: 6420, messages: 95 },
  { badges: 51, points: 7150, messages: 112 },
  { badges: 44, points: 5980, messages: 89 },
  { badges: 59, points: 8120, messages: 134 },
  { badges: 53, points: 6890, messages: 106 },
  { badges: 60, points: 7540, messages: 121 },
];

const DEFAULT_STAFF_LETTER_TEXT =
  "“ขอบคุณน้อง ๆ ทุกคนที่ตั้งใจทำกิจกรรม และสร้างเสียงหัวเราะให้บ้านของเรา พี่ดีใจนะที่ได้รู้จักทุกคน และหวังว่าค่ายนี้จะเป็นอีกหนึ่งความทรงจำดี ๆ ของน้อง ๆ นะ”";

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
      headline: "ไม่น่าเชื่อเลย",
      subline: "พวกเราปลดล็อคไปถึง",
    },
    {
      id: `slide-${houseIndex + 1}-game-score`,
      type: "game_score",
      points: stats.points,
      headline: "ยามศึกเราร่วมรบ",
      subline: "โอโห สุดยอดดด!",
    },
    {
      id: `slide-${houseIndex + 1}-house-messages`,
      type: "house_messages",
      count: stats.messages,
      label: "จดหมายที่ฝากไว้",
      unit: "ฉบับ",
    },
    {
      id: `slide-${houseIndex + 1}-staff-letter`,
      type: "staff_letter",
      teaser: "4 วันอาจดูสั้น แต่สำหรับพี่ มันมีความหมายมากนะ",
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
        index < 6
          ? createMockHouseSnapshot(house, index, "published", 1)
          : null,
      draft:
        index === 6 ? createMockHouseSnapshot(house, index, "draft", 1) : null,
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
