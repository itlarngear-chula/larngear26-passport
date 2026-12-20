import type {
  AdminBadgeBoothItem,
  AdminBadgeSummaryResponse,
  BadgeScanResponse,
  CamperBadgeCollectionResponse,
  CamperBadgeItem,
} from "@/types/badges";

export const MOCK_BADGE_HOUSES = [
  {
    id: "10000000-0000-4000-8000-000000000001",
    name: "บาซิล",
    color: "#009440",
  },
  {
    id: "10000000-0000-4000-8000-000000000002",
    name: "บาซูก้า",
    color: "#FE2510",
  },
  {
    id: "10000000-0000-4000-8000-000000000003",
    name: "บาหมี่",
    color: "#FFCC33",
  },
  {
    id: "10000000-0000-4000-8000-000000000004",
    name: "บานาน่า",
    color: "#FFFF66",
  },
  {
    id: "10000000-0000-4000-8000-000000000005",
    name: "บาบิโลน",
    color: "#27548A",
  },
  {
    id: "10000000-0000-4000-8000-000000000006",
    name: "บาเทนเดอร์",
    color: "#B22222",
  },
  {
    id: "10000000-0000-4000-8000-000000000007",
    name: "บารูเก้",
    color: "#33CCFF",
  },
  {
    id: "10000000-0000-4000-8000-000000000008",
    name: "บาบูน",
    color: "#FCCDEB",
  },
] as const;

export const MOCK_ADMIN_BOOTHS: ReadonlyArray<AdminBadgeBoothItem> = [
  {
    id: "30000000-0000-4000-8000-000000000001",
    number: 1,
    name: "ภาคอะไรน้ำลายเต็มพื้น",
    abbreviation: "CP&CEDT",
    badgeImage: "/images/badges/booths/cp-cedt.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-01-cpcedt-k9m2p7x4",
    manualCode: "CP2K7M9X",
    scanCount: 148,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000002",
    number: 2,
    name: "ช็อตฟีล 300V",
    abbreviation: "EE",
    badgeImage: "/images/badges/booths/ee.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-02-ee-r4t8w2n6",
    manualCode: "EE4T8W2N",
    scanCount: 132,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000003",
    number: 3,
    name: "ซ่อมเครื่องได้แต่ซ่อมใจคงจะไม่ไหว",
    abbreviation: "ME&AE",
    badgeImage: "/images/badges/booths/me-ae.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-03-me-h5j9v3q7",
    manualCode: "ME5J9V3Q",
    scanCount: 120,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000004",
    number: 4,
    name: "ปูนไม่แห้งห้ามกลับ",
    abbreviation: "CE",
    badgeImage: "/images/badges/booths/ce.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-04-ce-d6f2y8b4",
    manualCode: "CE6F2Y8B",
    scanCount: 115,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000005",
    number: 5,
    name: "เคมีตรงกันแค่ในบีกเกอร์",
    abbreviation: "Che&ChPE",
    badgeImage: "/images/badges/booths/che-chpe.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-05-che-p3n7c5z9",
    manualCode: "CH3N7C5Z",
    scanCount: 109,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000006",
    number: 6,
    name: "Optimize ทุกอย่างยกเว้นเวลานอน",
    abbreviation: "IE",
    badgeImage: "/images/badges/booths/ie.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-06-ie-w8s4k2m6",
    manualCode: "EA8S4K2M",
    scanCount: 98,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000007",
    number: 7,
    name: "รักษ์โลกแล้วขอรักเธอบ้างสิ",
    abbreviation: "Envi",
    badgeImage: "/images/badges/booths/envi.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-07-env-g7r3t9p5",
    manualCode: "EN7R3T9P",
    scanCount: 92,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000008",
    number: 8,
    name: "รู้ทุกพิกัดยกเว้นใจเธอ",
    abbreviation: "SV",
    badgeImage: "/images/badges/booths/sv.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-08-sv-q2v6x4h8",
    manualCode: "SV2V6X4H",
    scanCount: 86,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000009",
    number: 9,
    name: "ชาวร็อก(โลหะ)ชั้น 16",
    abbreviation: "Metal",
    badgeImage: "/images/badges/booths/metal.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-09-mt-b9m5d3f7",
    manualCode: "MT9M5D3F",
    scanCount: 81,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000010",
    number: 10,
    name: "สายมู(ดู)หิน",
    abbreviation: "GE",
    badgeImage: "/images/badges/booths/ge.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-10-mn-z4k8n2w6",
    manualCode: "MN4K8N2W",
    scanCount: 77,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000011",
    number: 11,
    name: "สุดต่านบ่อน้ำมัน",
    abbreviation: "PE",
    badgeImage: "/images/badges/booths/pe.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-11-pe-y6p2r9j4",
    manualCode: "PE6P2R9J",
    scanCount: 73,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000012",
    number: 12,
    name: "เรืองแสงในที่มืด",
    abbreviation: "NE",
    badgeImage: "/images/badges/booths/ne.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-12-nuc-c3h7s5v8",
    manualCode: "NU3H7S5V",
    scanCount: 68,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000013",
    number: 13,
    name: "คนค้าชิปสาขาสามย่าน",
    abbreviation: "Semi",
    badgeImage: "/images/badges/booths/semi.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-13-water-t8w4g2q9",
    manualCode: "WT8W4G2Q",
    scanCount: 64,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000014",
    number: 14,
    name: "ผู้สร้าง Skynet ตึก 100",
    abbreviation: "ROBOT",
    badgeImage: "/images/badges/booths/robot.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-14-auto-x5f9b3k7",
    manualCode: "AU5F9B3K",
    scanCount: 59,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000015",
    number: 15,
    name: "ชีวิตติดปีกแต่ตังค์ติดดิน",
    abbreviation: "Aero",
    badgeImage: "/images/badges/booths/aero.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-15-aero-j2d6m8p4",
    manualCode: "AE2D6M8P",
    scanCount: 54,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000016",
    number: 16,
    name: "มองไม่เห็นแต่มีอยู่จริง",
    abbreviation: "Nano",
    badgeImage: "/images/badges/booths/nano.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-16-nano-n7q3z5r9",
    manualCode: "NA7Q3Z5R",
    scanCount: 49,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000017",
    number: 17,
    name: "ปั้น 3D จนตาแฉะ",
    abbreviation: "ADME",
    badgeImage: "/images/badges/booths/adme.webp",
    isActive: true,
    qrToken: "lg26-dev-booth-17-adme-v4s8y2c6",
    manualCode: "AD4S8Y2C",
    scanCount: 44,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
  {
    id: "30000000-0000-4000-8000-000000000018",
    number: 18,
    name: "สัญญาณดีแต่ไม่มีคนคุย",
    abbreviation: "ICE",
    badgeImage: "/images/badges/booths/ice.webp",
    isActive: false,
    qrToken: "lg26-dev-booth-18-ice-k6t2h9x5",
    manualCode: "CE6T2H9X",
    scanCount: 0,
    updatedAt: "2026-12-18T08:00:00.000Z",
    updatedBy: null,
  },
];

function createCollectionFixture(
  earnedMap: ReadonlyMap<number, string>,
): CamperBadgeCollectionResponse {
  const badges: Array<CamperBadgeItem> = MOCK_ADMIN_BOOTHS.map((booth) => {
    const earnedAt = earnedMap.get(booth.number) ?? null;
    return {
      id: booth.id,
      number: booth.number,
      name: booth.name,
      abbreviation: booth.abbreviation,
      badgeImage: booth.badgeImage,
      isActive: booth.isActive,
      earned: earnedAt !== null,
      earnedAt,
    };
  });

  badges.sort((a, b) => {
    if (a.earned !== b.earned) return a.earned ? -1 : 1;
    if (a.earned && b.earned && a.earnedAt && b.earnedAt) {
      const diff = Date.parse(b.earnedAt) - Date.parse(a.earnedAt);
      if (diff !== 0) return diff;
    }
    return a.number - b.number;
  });

  return {
    earnedCount: earnedMap.size,
    totalCount: badges.length,
    badges,
  };
}

/** 0 / 18 earned fixture */
export const MOCK_BADGES_EMPTY: CamperBadgeCollectionResponse =
  createCollectionFixture(new Map());

/** Partial (6 / 18) earned fixture */
export const MOCK_BADGES_PARTIAL: CamperBadgeCollectionResponse =
  createCollectionFixture(
    new Map([
      [1, "2026-12-19T09:10:00.000Z"],
      [2, "2026-12-19T09:25:00.000Z"],
      [4, "2026-12-19T09:40:00.000Z"],
      [7, "2026-12-19T10:05:00.000Z"],
      [11, "2026-12-19T10:30:00.000Z"],
      [15, "2026-12-19T11:00:00.000Z"],
    ]),
  );

/** All 18 / 18 earned fixture */
export const MOCK_BADGES_FULL: CamperBadgeCollectionResponse =
  createCollectionFixture(
    new Map(
      MOCK_ADMIN_BOOTHS.map((booth, idx) => [
        booth.number,
        new Date(Date.UTC(2026, 11, 19, 9, idx * 5, 0)).toISOString(),
      ]),
    ),
  );

/** Static scan result fixtures covering every status for both QR and manual flows */
export const MOCK_SCAN_RESULT_FIXTURES: Record<
  | "success"
  | "already_collected"
  | "invalid"
  | "inactive"
  | "rate_limited"
  | "no_house",
  BadgeScanResponse
> = {
  success: {
    status: "success",
    badge: {
      id: MOCK_ADMIN_BOOTHS[0].id,
      number: MOCK_ADMIN_BOOTHS[0].number,
      name: MOCK_ADMIN_BOOTHS[0].name,
      abbreviation: MOCK_ADMIN_BOOTHS[0].abbreviation,
      badgeImage: MOCK_ADMIN_BOOTHS[0].badgeImage,
      earnedAt: "2026-12-19T10:15:00.000Z",
    },
  },
  already_collected: {
    status: "already_collected",
    badge: {
      id: MOCK_ADMIN_BOOTHS[0].id,
      number: MOCK_ADMIN_BOOTHS[0].number,
      name: MOCK_ADMIN_BOOTHS[0].name,
      abbreviation: MOCK_ADMIN_BOOTHS[0].abbreviation,
      badgeImage: MOCK_ADMIN_BOOTHS[0].badgeImage,
      earnedAt: "2026-12-19T09:10:00.000Z",
    },
  },
  invalid: { status: "invalid", badge: null },
  inactive: { status: "inactive", badge: null },
  rate_limited: { status: "rate_limited", badge: null, retryAfter: 45 },
  no_house: { status: "no_house", badge: null },
};

/** Admin summary fixture covering all 8 houses and 18 booths */
export const MOCK_ADMIN_BADGE_SUMMARY: AdminBadgeSummaryResponse = (() => {
  const houses = MOCK_BADGE_HOUSES.map((house, hIdx) => {
    const booths = MOCK_ADMIN_BOOTHS.map((booth, bIdx) => {
      const uniqueScans = booth.isActive ? (hIdx * 3 + bIdx * 2 + 5) % 24 : 0;
      return {
        boothId: booth.id,
        number: booth.number,
        uniqueScans,
      };
    });
    const totalUniqueScans = booths.reduce((sum, b) => sum + b.uniqueScans, 0);
    return {
      houseId: house.id,
      houseName: house.name,
      color: house.color,
      totalUniqueScans,
      booths,
    };
  });

  const booths = MOCK_ADMIN_BOOTHS.map((booth) => {
    const uniqueScans = houses.reduce((sum, h) => {
      const entry = h.booths.find((b) => b.boothId === booth.id);
      return sum + (entry?.uniqueScans ?? 0);
    }, 0);
    return {
      boothId: booth.id,
      number: booth.number,
      name: booth.name,
      abbreviation: booth.abbreviation,
      isActive: booth.isActive,
      uniqueScans,
    };
  });

  const totalUniqueScans = houses.reduce(
    (sum, h) => sum + h.totalUniqueScans,
    0,
  );

  return {
    totalUniqueScans,
    booths,
    houses,
  };
})();
