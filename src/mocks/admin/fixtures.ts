import type {
  AdminAuditEntry,
  AdminCamper,
  AdminDashboardSummary,
  AdminHouse,
  AdminImportPreviewResponse,
  AdminMockActor,
  AdminWrapStatus,
} from "@/types/admin";

/* -------------------------------------------------------------------------- */
/*  Mock Admin Sessions (staff vs super_admin)                                */
/* -------------------------------------------------------------------------- */

export const MOCK_ADMIN_SUPER: AdminMockActor = {
  id: "34034794-e8dc-4a76-b406-d80b0260a86d",
  name: "พี่ไอซ์",
  email: "ice.admin@larngear.org",
  adminRole: "super_admin",
};

export const MOCK_ADMIN_STAFF: AdminMockActor = {
  id: "7b221a90-4f10-4b2a-9a11-1188a02c5f01",
  name: "พี่บีม",
  email: "beam.staff@larngear.org",
  adminRole: "staff",
};

/* -------------------------------------------------------------------------- */
/*  8 Houses Fixture (matches BE house catalog & design mockups)              */
/* -------------------------------------------------------------------------- */

const HOUSE_IDS = [
  "10000000-0000-4000-8000-000000000001",
  "10000000-0000-4000-8000-000000000002",
  "10000000-0000-4000-8000-000000000003",
  "10000000-0000-4000-8000-000000000004",
  "10000000-0000-4000-8000-000000000005",
  "10000000-0000-4000-8000-000000000006",
  "10000000-0000-4000-8000-000000000007",
  "10000000-0000-4000-8000-000000000008",
] as const;

const HOUSE_SPECS: ReadonlyArray<{
  id: string;
  name: string;
  color: string;
  themeKey: string;
  motto: string;
  description: string;
  imageReference: string;
  wrapStatus: AdminWrapStatus;
}> = [
  {
    id: HOUSE_IDS[0],
    name: "บ้าน 1",
    color: "#fcacc9",
    themeKey: "pink",
    motto: "อบอุ่นทุกก้าว พร้อมลุยไปด้วยกัน",
    description: "บ้านที่เต็มไปด้วยรอยยิ้ม พี่ๆ พร้อมดูแลน้องทุกช่วงเวลาตลอดค่าย",
    imageReference: "/images/houses/house-1.png",
    wrapStatus: "published",
  },
  {
    id: HOUSE_IDS[1],
    name: "บ้าน 2",
    color: "#f9eb4c",
    themeKey: "yellow",
    motto: "สว่างไสวทุกไอเดีย ไม่มีคำว่ายอมแพ้",
    description: "รวมพลังความสดใสและไอเดียสร้างสรรค์ของชาววิศวะรุ่นใหม่",
    imageReference: "/images/houses/house-2.png",
    wrapStatus: "published",
  },
  {
    id: HOUSE_IDS[2],
    name: "บ้าน 3",
    color: "#8efdea",
    themeKey: "mint",
    motto: "นิ่ง สงบ แต่มั่นคงทุกสถานการณ์",
    description: "บ้านสายชิลที่พร้อมซัพพอร์ตกันทั้งเรื่องเรียนและกิจกรรมค่าย",
    imageReference: "/images/houses/house-3.png",
    wrapStatus: "draft",
  },
  {
    id: HOUSE_IDS[3],
    name: "บ้าน 4",
    color: "#dbbcf5",
    themeKey: "lavender",
    motto: "ล้มได้ แต่ลุกให้ไวกว่าเดิม",
    description: "บ้านที่เชื่อว่าทุกคำถามมีคำตอบ ถ้าเราช่วยกันหา พี่ๆ บ้าน 4 พร้อมดูแลน้องตลอดค่าย",
    imageReference: "/images/houses/house-4.png",
    wrapStatus: "published",
  },
  {
    id: HOUSE_IDS[4],
    name: "บ้าน 5",
    color: "#ff9b42",
    themeKey: "orange",
    motto: "พลังเต็มร้อย ลุยทุกฐานไม่มีถอย",
    description: "บ้านสายพลังที่พร้อมปลุกไฟความฝันวิศวกรให้ลุกโชนตลอดค่าย",
    imageReference: "/images/houses/house-5.png",
    wrapStatus: "draft",
  },
  {
    id: HOUSE_IDS[5],
    name: "บ้าน 6",
    color: "#b3cee9",
    themeKey: "sky",
    motto: "ก้าวไปข้างหน้าอย่างเข้าใจและใส่ใจ",
    description: "บ้านที่รับฟังทุกเรื่องราวและเติบโตไปพร้อมกับเพื่อนใหม่",
    imageReference: "/images/houses/house-6.png",
    wrapStatus: "unavailable",
  },
  {
    id: HOUSE_IDS[6],
    name: "บ้าน 7",
    color: "#6ee7b7",
    themeKey: "emerald",
    motto: "เติบโตไปด้วยกันเหมือนต้นไม้ใหญ่",
    description: "พื้นที่ปลอดภัยสำหรับลองผิดลองถูกและค้นหาความชอบของตัวเอง",
    imageReference: "/images/houses/house-7.png",
    wrapStatus: "published",
  },
  {
    id: HOUSE_IDS[7],
    name: "บ้าน 8",
    color: "#ffd8af",
    themeKey: "peach",
    motto: "มิตรภาพดีๆ เริ่มต้นที่นี่เสมอ",
    description: "บ้านที่เป็นกันเองสุดๆ พร้อมสร้างความทรงจำที่ไม่มีวันลืม",
    imageReference: "/images/houses/house-8.png",
    wrapStatus: "draft",
  },
];

export const MOCK_HOUSE_WRAP_STATUS: Readonly<Record<string, AdminWrapStatus>> =
  Object.fromEntries(HOUSE_SPECS.map((h) => [h.id, h.wrapStatus]));

/* -------------------------------------------------------------------------- */
/*  2,000 Campers Deterministic Fixture                                       */
/* -------------------------------------------------------------------------- */

const FIRST_NAMES = [
  "ปุณณภพ",
  "ณัฐธิดา",
  "ภูริณัฐ",
  "กัญญาณัฐ",
  "ธีรภัทร์",
  "แพรวา",
  "พิชชาภา",
  "จิรายุ",
  "กิตติภพ",
  "ชญานิศ",
  "ธนกฤต",
  "พิมพ์ชนก",
  "วรเมธ",
  "อภิชญา",
  "ศุภวิชญ์",
  "นภัสสร",
] as const;

const LAST_NAMES = [
  "ธนากร",
  "ศรีสุข",
  "วงศ์ไพบูลย์",
  "เจริญรุ่งเรืองวัฒนากุล",
  "สมบูรณ์ชัย",
  "อินทรประเสริฐ",
  "แก้วมณี",
  "ทองดี",
  "รัตนพงศ์",
  "สุวรรณโชติ",
  "ประเสริฐกุล",
  "วัฒนากูล",
] as const;

const NICKNAMES = [
  "ข้าวปั้น",
  "มิว",
  "ต้นกล้า",
  "เฟรนช์ฟรายส์ทอดกรอบพิเศษ",
  "บอส",
  "แพรวา",
  "พีช",
  "จีน",
  "ภู",
  "มายด์",
  "ปาล์ม",
  "น้ำหวาน",
  "นนท์",
  "พลอย",
  "ไทม์",
  "แป้ง",
] as const;

const DEPARTMENTS = [
  "คอมพิวเตอร์",
  "ไฟฟ้า",
  "เครื่องกล",
  "โยธา",
  "อุตสาหการ",
  "เคมี",
  "สิ่งแวดล้อม",
  "ICE",
] as const;

export const MOCK_TOTAL_CAMPERS = 2000;

function makeCamperUuid(indexOneBased: number): string {
  const hex = indexOneBased.toString(16).padStart(12, "0");
  return `20000000-0000-4000-8000-${hex}`;
}

export function createMockCampers(
  count = MOCK_TOTAL_CAMPERS,
): Array<AdminCamper> {
  const result: Array<AdminCamper> = [];
  const baseCreated = Date.parse("2026-12-12T03:00:00.000Z");

  for (let i = 1; i <= count; i += 1) {
    const lgId = `LG26-${String(i).padStart(4, "0")}`;
    const firstName = FIRST_NAMES[(i - 1) % FIRST_NAMES.length];
    const lastName =
      LAST_NAMES[(Math.floor((i - 1) / 2) + (i - 1)) % LAST_NAMES.length];
    const nickname = NICKNAMES[(i - 1) % NICKNAMES.length];

    // House assignment: ~1% unassigned (every 100th camper), rest evenly across 8 houses
    // Keep first 8 matching the design mockup screenshots closely
    const first8Houses = [0, 3, 1, 5, 2, 7, 4, 6];
    const houseId =
      i <= 8
        ? HOUSE_IDS[first8Houses[i - 1]]
        : i % 100 === 0
          ? null
          : HOUSE_IDS[(i - 1) % HOUSE_IDS.length];

    // Deactivated: camper #6 ("น้องแพรวา") + every 80th camper (~26 deactivated total)
    const isDeactivated = i === 6 || (i > 10 && i % 80 === 0);

    // Onboarding: #2, #5, #7 not completed (matching screenshots) + ~12% not completed overall
    const isOnboarded =
      i === 2 || i === 5 || i === 7 ? false : i % 9 !== 0;

    const createdIso = new Date(baseCreated + i * 60_000).toISOString();
    const updatedIso = new Date(
      baseCreated + (i + 120) * 60_000,
    ).toISOString();

    result.push({
      id: makeCamperUuid(i),
      lgId,
      firstName,
      lastName,
      nickname,
      displayName: `น้อง${nickname}`,
      department: DEPARTMENTS[(i - 1) % DEPARTMENTS.length],
      avatarKey: `avatar-${((i - 1) % 6) + 1}`,
      houseId,
      onboardingCompletedAt: isOnboarded ? updatedIso : null,
      deactivatedAt: isDeactivated ? "2026-12-17T02:13:00.000Z" : null,
      createdAt: createdIso,
      updatedAt: updatedIso,
    });
  }

  return result;
}

export function createMockHouses(
  campers: ReadonlyArray<AdminCamper>,
): Array<AdminHouse> {
  const counts = new Map<string, { memberCount: number; onboarded: number }>();
  for (const h of HOUSE_SPECS) {
    counts.set(h.id, { memberCount: 0, onboarded: 0 });
  }
  for (const c of campers) {
    if (!c.houseId || c.deactivatedAt) continue;
    const bucket = counts.get(c.houseId);
    if (!bucket) continue;
    bucket.memberCount += 1;
    if (c.onboardingCompletedAt) bucket.onboarded += 1;
  }

  return HOUSE_SPECS.map((spec) => {
    const stat = counts.get(spec.id) ?? { memberCount: 0, onboarded: 0 };
    return {
      id: spec.id,
      name: spec.name,
      color: spec.color,
      themeKey: spec.themeKey,
      description: spec.description,
      motto: spec.motto,
      imageReference: spec.imageReference,
      memberCount: stat.memberCount,
      onboardingCompleted: stat.onboarded,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-18T10:00:00.000Z",
    };
  });
}

/* -------------------------------------------------------------------------- */
/*  Summary Fixtures (Zero & Full)                                            */
/* -------------------------------------------------------------------------- */

export const MOCK_SUMMARY_ZERO: AdminDashboardSummary = {
  campers: {
    total: 0,
    active: 0,
    deactivated: 0,
    onboardingCompleted: 0,
    unassigned: 0,
  },
  houses: HOUSE_SPECS.map((h) => ({
    id: h.id,
    name: h.name,
    memberCount: 0,
    onboardingCompleted: 0,
    wrapStatus: "unavailable",
  })),
  messagesLast24Hours: 0,
  lettersAwaitingReview: 0,
  publishedFaqCount: 0,
  sources: {
    messages: true,
    letters: true,
    wrap: true,
    faq: true,
  },
  generatedAt: "2026-12-19T03:24:00.000Z",
};

export function computeMockSummary(
  campers: ReadonlyArray<AdminCamper>,
  houses: ReadonlyArray<AdminHouse>,
): AdminDashboardSummary {
  let active = 0;
  let deactivated = 0;
  let onboardingCompleted = 0;
  let unassigned = 0;

  for (const c of campers) {
    if (c.deactivatedAt) {
      deactivated += 1;
    } else {
      active += 1;
      if (c.onboardingCompletedAt) onboardingCompleted += 1;
      if (!c.houseId) unassigned += 1;
    }
  }

  return {
    campers: {
      total: campers.length,
      active,
      deactivated,
      onboardingCompleted,
      unassigned,
    },
    houses: houses.map((h) => ({
      id: h.id,
      name: h.name,
      memberCount: h.memberCount,
      onboardingCompleted: h.onboardingCompleted,
      wrapStatus: MOCK_HOUSE_WRAP_STATUS[h.id] ?? "unavailable",
    })),
    messagesLast24Hours: campers.length > 0 ? 142 : 0,
    lettersAwaitingReview: campers.length > 0 ? 17 : 0,
    publishedFaqCount: campers.length > 0 ? 24 : 0,
    sources: {
      messages: true,
      letters: true,
      wrap: true,
      faq: true,
    },
    generatedAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/*  Import Preview with Errors Fixture                                        */
/* -------------------------------------------------------------------------- */

export const MOCK_IMPORT_PREVIEW_WITH_ERRORS: AdminImportPreviewResponse = {
  batchId: "30000000-0000-4000-8000-000000000099",
  status: "failed",
  summary: {
    created: 208,
    updated: 4,
    unchanged: 28,
    invalid: 5,
    updateExisting: false,
    errors: [
      {
        row: 18,
        field: "house",
        message: "House was not found.",
      },
      {
        row: 44,
        field: "lg_id",
        message: "Expected 2–32 letters, digits, underscores, or hyphens.",
      },
      {
        row: 87,
        field: "lg_id",
        message: "Duplicate LG ID (first seen on row 52).",
      },
      {
        row: 102,
        field: "nickname",
        message: "Expected text of at most 100 characters.",
      },
      {
        row: 156,
        field: "lg_id",
        message: "Expected 2–32 letters, digits, underscores, or hyphens.",
      },
    ],
  },
};

/* -------------------------------------------------------------------------- */
/*  Audit Entries Fixture                                                     */
/* -------------------------------------------------------------------------- */

export function createMockAuditEntries(): Array<AdminAuditEntry> {
  return [
    {
      id: "40000000-0000-4000-8000-000000000007",
      adminId: MOCK_ADMIN_SUPER.id,
      action: "campers.update",
      entityType: "camper",
      entityId: makeCamperUuid(2),
      meta: {
        before: { houseId: HOUSE_IDS[0] },
        after: { houseId: HOUSE_IDS[3] },
      },
      createdAt: "2026-12-19T03:21:07.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000006",
      adminId: MOCK_ADMIN_SUPER.id,
      action: "campers.import",
      entityType: "camper_import_batch",
      entityId: "30000000-0000-4000-8000-000000000001",
      meta: {
        before: { status: "previewed" },
        after: {
          status: "committed",
          created: 208,
          updated: 0,
          unchanged: 32,
          invalid: 0,
        },
      },
      createdAt: "2026-12-19T02:40:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000005",
      adminId: MOCK_ADMIN_SUPER.id,
      action: "campers.deactivate",
      entityType: "camper",
      entityId: makeCamperUuid(6),
      meta: {
        before: { active: true },
        after: { active: false },
      },
      createdAt: "2026-12-19T02:13:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000004",
      adminId: MOCK_ADMIN_SUPER.id,
      action: "houses.update",
      entityType: "house",
      entityId: HOUSE_IDS[3],
      meta: {
        before: {},
        after: {},
      },
      createdAt: "2026-12-18T11:30:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000003",
      adminId: MOCK_ADMIN_SUPER.id,
      action: "campers.reset_onboarding",
      entityType: "camper",
      entityId: makeCamperUuid(5),
      meta: {
        before: { onboarded: true },
        after: { onboarded: false },
      },
      createdAt: "2026-12-18T08:15:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000002",
      adminId: MOCK_ADMIN_STAFF.id,
      action: "campers.import.preview",
      entityType: "camper_import_batch",
      entityId: "30000000-0000-4000-8000-000000000001",
      meta: {
        before: {},
        after: {
          status: "previewed",
          created: 208,
          updated: 0,
          unchanged: 32,
          invalid: 0,
        },
      },
      createdAt: "2026-12-18T06:00:00.000Z",
    },
    {
      id: "40000000-0000-4000-8000-000000000001",
      adminId: MOCK_ADMIN_SUPER.id,
      action: "campers.reactivate",
      entityType: "camper",
      entityId: makeCamperUuid(3),
      meta: {
        before: { active: false },
        after: { active: true },
      },
      createdAt: "2026-12-17T04:00:00.000Z",
    },
  ];
}
