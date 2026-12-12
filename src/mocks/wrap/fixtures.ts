import type {
  AdminHouseWrapDetail,
  AdminManualWrapInputs,
  AdminWrapSettings,
  MyWrapResponse,
  WrapHouseSummary,
  WrapSlide,
  WrapSnapshot,
} from "@/types/wrap";

export const MOCK_WRAP_HOUSES: ReadonlyArray<WrapHouseSummary> = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "House 1",
    color: "#3F3F95",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "House 2",
    color: "#F43F5E",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "House 3",
    color: "#FFA54A",
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    name: "House 4",
    color: "#10B981",
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    name: "House 5",
    color: "#2120D4",
  },
  {
    id: "00000000-0000-4000-8000-000000000006",
    name: "House 6",
    color: "#E27EB4",
  },
  {
    id: "00000000-0000-4000-8000-000000000007",
    name: "House 7",
    color: "#093165",
  },
  {
    id: "00000000-0000-4000-8000-000000000008",
    name: "House 8",
    color: "#DBBCF5",
  },
];

function buildFullSlides(
  house: WrapHouseSummary,
  index: number,
): Array<WrapSlide> {
  const num = index + 1;
  return [
    {
      id: `slide-${num}-intro`,
      type: "intro",
      title: `LG26 Wrap · ${house.name}`,
      subtitle: "ความทรงจำตลอดค่ายลานเกียร์ครั้งที่ 26 ของพวกเรา",
      coverImageUrl: "/images/login-bg.png",
    },
    {
      id: `slide-${num}-stats`,
      type: "stats",
      title: `ตัวเลขแห่งความทรงจำของ ${house.name}`,
      metrics: [
        {
          key: "messages",
          label: "ข้อความบนบอร์ดบ้าน",
          value: 120 + num * 17,
          unit: "ข้อความ",
        },
        {
          key: "letters",
          label: "จดหมายที่ส่งหากัน",
          value: 85 + num * 11,
          unit: "ฉบับ",
        },
        {
          key: "members",
          label: "สมาชิกในบ้าน",
          value: 28 + (num % 4),
          unit: "คน",
        },
      ],
    },
    {
      id: `slide-${num}-highlight`,
      type: "highlight",
      title: "ประโยคเด็ดประจำบ้าน",
      quote: `ขอบคุณทุกคนใน ${house.name} ที่ทำให้ค่ายลานเกียร์ปีนี้สนุกที่สุด!`,
      authorLabel: `ตัวแทน ${house.name}`,
      imageUrl: "/images/login-mascot.png",
    },
    {
      id: `slide-${num}-top`,
      type: "top_contributors",
      title: "สายเม้าท์ประจำบอร์ดบ้าน",
      items: [
        {
          displayName: `น้องเอ็ม (${house.name})`,
          avatarKey: "preset:1",
          count: 34 + num,
          label: "ข้อความ",
        },
        {
          displayName: `น้องบีม (${house.name})`,
          avatarKey: "preset:2",
          count: 27 + num,
          label: "ข้อความ",
        },
        {
          displayName: `น้องฟ้า (${house.name})`,
          avatarKey: "preset:3",
          count: 21 + num,
          label: "ข้อความ",
        },
      ],
    },
    {
      id: `slide-${num}-award`,
      type: "award",
      awardTitle: "รางวัลบ้านพลังล้น",
      recipientLabel: house.name,
      description: "ส่งพลังบวกและเสียงหัวเราะตลอดทุกฐานกิจกรรม",
      badgeImageUrl: "/images/sparkle.png",
    },
    {
      id: `slide-${num}-gallery`,
      type: "gallery",
      title: "ภาพความทรงจำ",
      images: [
        {
          imageUrl: "/images/login-mascot.png",
          caption: `รวมพล ${house.name} วันแรก`,
        },
        { imageUrl: "/images/login-bg.png", caption: "บรรยากาศค่ายคืนสุดท้าย" },
      ],
    },
    {
      id: `slide-${num}-outro`,
      type: "outro",
      title: "แล้วเจอกันที่ลานเกียร์นะ!",
      message: `เก็บความทรงจำของ ${house.name} ไว้ในใจตลอดไป`,
      shareImageUrl: "/images/login-mascot.png",
    },
  ];
}

export function createMockHouseSnapshot(
  house: WrapHouseSummary,
  index: number,
  status: "draft" | "published" = "published",
  version = 1,
): WrapSnapshot {
  const now = "2026-12-20T12:00:00.000Z";
  return {
    id: `30000000-0000-4000-8000-0000000000${String(index + 1).padStart(2, "0")}`,
    houseId: house.id,
    version,
    status,
    slides: buildFullSlides(house, index),
    generatedAt: now,
    updatedAt: now,
    publishedAt: status === "published" ? now : null,
    publishedBy:
      status === "published" ? "44444444-4444-4444-8444-444444444444" : null,
  };
}

/** Snapshot with sparse/missing optional fields AND an unknown slide type to test resilience. */
export const MOCK_MISSING_DATA_SNAPSHOT: WrapSnapshot = {
  id: "30000000-0000-4000-8000-000000000099",
  houseId: MOCK_WRAP_HOUSES[0].id,
  version: 1,
  status: "published",
  generatedAt: "2026-12-20T12:00:00.000Z",
  updatedAt: "2026-12-20T12:00:00.000Z",
  publishedAt: "2026-12-20T12:00:00.000Z",
  publishedBy: "44444444-4444-4444-8444-444444444444",
  slides: [
    {
      id: "missing-intro",
      type: "intro",
      title: "LG26 Wrap · House 1",
      subtitle: null,
      coverImageUrl: null,
    },
    {
      id: "future-slide-unknown",
      type: "future_3d_hologram",
      payload: { unsupported: true },
    },
    {
      id: "missing-stats",
      type: "stats",
      title: "สถิติบ้าน",
      metrics: [],
    },
    {
      id: "hidden-slide",
      type: "highlight",
      hidden: true,
      title: "Hidden",
      quote: "Should not render",
      authorLabel: null,
      imageUrl: null,
    },
    {
      id: "missing-outro",
      type: "outro",
      title: "ขอบคุณที่มาร่วมค่าย",
      message: "แล้วพบกันใหม่!",
      shareImageUrl: null,
    },
  ],
};

export const MOCK_CAMPER_WRAP_STATES: Record<
  "not_open" | "not_published" | "no_house" | "missing_data",
  MyWrapResponse
> = {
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
    opensAt: "2026-12-20T12:00:00.000Z",
    house: MOCK_WRAP_HOUSES[0],
    snapshot: null,
  },
  no_house: {
    status: "no_house",
    isOpen: true,
    opensAt: "2026-12-20T12:00:00.000Z",
    house: null,
    snapshot: null,
  },
  missing_data: {
    status: "ready",
    isOpen: true,
    opensAt: "2026-12-20T12:00:00.000Z",
    house: MOCK_WRAP_HOUSES[0],
    snapshot: MOCK_MISSING_DATA_SNAPSHOT,
  },
};

export function createInitialMockAdminState(): {
  settings: AdminWrapSettings;
  detailsByHouseId: Map<string, AdminHouseWrapDetail>;
} {
  const detailsByHouseId = new Map<string, AdminHouseWrapDetail>();

  MOCK_WRAP_HOUSES.forEach((house, index) => {
    const published = createMockHouseSnapshot(house, index, "published", 1);
    const manualInputs: AdminManualWrapInputs = {
      highlightQuote: `ขอบคุณทุกคนใน ${house.name} ที่ทำให้ค่ายลานเกียร์ปีนี้สนุกที่สุด!`,
      highlightAuthor: `ตัวแทน ${house.name}`,
      awardTitle: "รางวัลบ้านพลังล้น",
      awardRecipient: house.name,
      awardDescription: "ส่งพลังบวกและเสียงหัวเราะตลอดทุกฐานกิจกรรม",
      outroMessage: `เก็บความทรงจำของ ${house.name} ไว้ในใจตลอดไป`,
    };
    detailsByHouseId.set(house.id, {
      house,
      draft: null,
      published,
      manualInputs,
    });
  });

  return {
    settings: {
      isOpen: true,
      opensAt: "2026-12-20T12:00:00.000Z",
    },
    detailsByHouseId,
  };
}
