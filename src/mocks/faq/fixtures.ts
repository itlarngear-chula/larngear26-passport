import type {
  AdminFaqCategory,
  AdminFaqItem,
  CamperFaqResponse,
  FaqCategoryGroup,
} from "@/types/faq";

const BASE_TIME = "2026-12-16T10:00:00.000Z";
const MOCK_ADMIN_ID = "44444444-4444-4444-8444-444444444444";

export const MOCK_FAQ_CATEGORIES: ReadonlyArray<AdminFaqCategory> = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    name: "เกี่ยวกับค่ายลานเกียร์",
    sortOrder: 0,
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
    deletedAt: null,
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    name: "การเตรียมตัวและอุปกรณ์",
    sortOrder: 1,
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
    deletedAt: null,
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    name: "การเดินทางและที่พัก",
    sortOrder: 2,
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
    deletedAt: null,
  },
];

export const MOCK_FAQ_ITEMS: ReadonlyArray<AdminFaqItem> = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    categoryId: MOCK_FAQ_CATEGORIES[0].id,
    question: "ค่ายลานเกียร์ คืออะไร?",
    answer:
      "ค่ายที่จัดขึ้นทุก ๆ ปีโดยนิสิตวิศวจุฬาฯ เพื่อเปิดโอกาสให้น้อง ๆ นักเรียนมัธยมศึกษาตอนปลายได้เข้ามาทำความรู้จักกับการเรียนในคณะวิศวกรรมศาสตร์มากขึ้น ผ่านกิจกรรมหลากหลายรูปแบบ",
    sortOrder: 0,
    isPublished: true,
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
    updatedBy: MOCK_ADMIN_ID,
    deletedAt: null,
    deletedBy: null,
  },
  {
    id: "22222222-2222-4222-8222-222222222202",
    categoryId: MOCK_FAQ_CATEGORIES[0].id,
    question: "ค่ายลานเกียร์ครั้งที่ 26 จัดวันไหน?",
    answer:
      "จัดระหว่างวันที่ **22-25 ธันวาคม 2569** ณ คณะวิศวกรรมศาสตร์ จุฬาลงกรณ์มหาวิทยาลัย\nสามารถติดตามประกาศเพิ่มเติมได้ที่ https://larngear.org",
    sortOrder: 1,
    isPublished: true,
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
    updatedBy: MOCK_ADMIN_ID,
    deletedAt: null,
    deletedBy: null,
  },
  {
    id: "22222222-2222-4222-8222-222222222203",
    categoryId: MOCK_FAQ_CATEGORIES[1].id,
    question: "ต้องเตรียมชุดและอุปกรณ์อะไรไปบ้าง?",
    answer:
      "สิ่งที่น้อง ๆ ควรเตรียมมา:\n- เสื้อผ้าลำลองที่ใส่สบายและรองเท้าผ้าใบ\n- ยาประจำตัว (ถ้ามี) และขวดน้ำส่วนตัว\n- บัตรประชาชนหรือบัตรนักเรียนสำหรับลงทะเบียน",
    sortOrder: 0,
    isPublished: true,
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
    updatedBy: MOCK_ADMIN_ID,
    deletedAt: null,
    deletedBy: null,
  },
  {
    id: "22222222-2222-4222-8222-222222222204",
    categoryId: MOCK_FAQ_CATEGORIES[1].id,
    question: "สามารถนำโทรศัพท์มือถือเข้าค่ายได้ไหม?",
    answer:
      "นำมาได้ครับ และต้องใช้สำหรับเข้าใช้งาน **LG26 Passport** ระหว่างทำกิจกรรม แต่ขอความร่วมมืองดใช้ขณะฟังบรรยายหรือทำกิจกรรมฐาน",
    sortOrder: 1,
    isPublished: true,
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
    updatedBy: MOCK_ADMIN_ID,
    deletedAt: null,
    deletedBy: null,
  },
  {
    id: "22222222-2222-4222-8222-222222222205",
    categoryId: MOCK_FAQ_CATEGORIES[2].id,
    question: "เดินทางมาคณะวิศวกรรมศาสตร์ จุฬาฯ ยังไงได้บ้าง?",
    answer:
      "สามารถเดินทางได้สะดวกหลายเส้นทาง:\n- **MRT สามย่าน** ทางออก 2 เดินประมาณ 8 นาที\n- **BTS สยาม** แล้วต่อรถป๊อปสาย 1 หรือ 4 เข้ามาที่คณะ",
    sortOrder: 0,
    isPublished: true,
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
    updatedBy: MOCK_ADMIN_ID,
    deletedAt: null,
    deletedBy: null,
  },
  {
    id: "22222222-2222-4222-8222-222222222206",
    categoryId: MOCK_FAQ_CATEGORIES[2].id,
    question: "คำถามฉบับร่าง (ยังไม่เผยแพร่)",
    answer: "ข้อความนี้เป็นตัวอย่าง FAQ ที่ซ่อนไว้สำหรับหน้า Admin",
    sortOrder: 1,
    isPublished: false,
    createdAt: BASE_TIME,
    updatedAt: BASE_TIME,
    updatedBy: MOCK_ADMIN_ID,
    deletedAt: null,
    deletedBy: null,
  },
];

export function groupPublishedFaqs(
  categories: ReadonlyArray<AdminFaqCategory>,
  items: ReadonlyArray<AdminFaqItem>,
  query?: string,
): CamperFaqResponse {
  const keyword = query?.trim().toLowerCase() ?? "";
  const activeCategories = categories
    .filter((c) => c.deletedAt === null)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  let latestUpdatedAt: string | null = null;
  const grouped: Array<FaqCategoryGroup> = [];

  for (const cat of activeCategories) {
    const categoryMatches =
      keyword.length > 0 && cat.name.toLowerCase().includes(keyword);
    const matchedFaqs = items
      .filter(
        (item) =>
          item.categoryId === cat.id &&
          item.isPublished &&
          item.deletedAt === null &&
          (keyword.length === 0 ||
            categoryMatches ||
            item.question.toLowerCase().includes(keyword) ||
            item.answer.toLowerCase().includes(keyword)),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
      .map((item) => {
        if (!latestUpdatedAt || item.updatedAt > latestUpdatedAt) {
          latestUpdatedAt = item.updatedAt;
        }
        return {
          id: item.id,
          question: item.question,
          answer: item.answer,
          sortOrder: item.sortOrder,
          updatedAt: item.updatedAt,
        };
      });

    if (matchedFaqs.length > 0) {
      grouped.push({
        id: cat.id,
        name: cat.name,
        sortOrder: cat.sortOrder,
        faqs: matchedFaqs,
      });
    }
  }

  return {
    categories: grouped,
    updatedAt: latestUpdatedAt,
  };
}

export function createManyCategoriesFixture(): CamperFaqResponse {
  const names = [
    "เกี่ยวกับค่าย",
    "การสมัคร",
    "การเตรียมตัว",
    "การเดินทาง",
    "ที่พักและอาหาร",
    "กิจกรรมฐาน",
    "ความปลอดภัย",
    "LG Passport",
    "เกียรติบัตร",
    "ติดต่อพี่ค่าย",
  ];
  return {
    categories: names.map((name, idx) => ({
      id: `33333333-3333-4333-8333-${String(idx + 1).padStart(12, "0")}`,
      name,
      sortOrder: idx,
      faqs: [
        {
          id: `44444444-4444-4444-8444-${String(idx + 1).padStart(12, "0")}`,
          question: `คำถามตัวอย่างหมวด${name} #1`,
          answer: `รายละเอียดคำตอบของหมวด **${name}** เพื่อทดสอบการเลื่อนแท็บแนวนอนบนหน้าจอมือถือ`,
          sortOrder: 0,
          updatedAt: BASE_TIME,
        },
      ],
    })),
    updatedAt: BASE_TIME,
  };
}

export function createHundredPlusFaqsFixture(): CamperFaqResponse {
  const categoryNames = [
    "เกี่ยวกับค่าย",
    "การเตรียมตัว",
    "กิจกรรมวิชาการ",
    "กิจกรรมสันทนาการ",
    "อาหารและที่พัก",
    "การเดินทาง",
  ];
  const perCategory = 18; // 6 * 18 = 108 FAQs
  return {
    categories: categoryNames.map((name, catIdx) => ({
      id: `55555555-5555-4555-8555-${String(catIdx + 1).padStart(12, "0")}`,
      name,
      sortOrder: catIdx,
      faqs: Array.from({ length: perCategory }, (_, itemIdx) => ({
        id: `66666666-6666-4666-8666-${String(catIdx * 100 + itemIdx + 1).padStart(12, "0")}`,
        question: `[${catIdx * perCategory + itemIdx + 1}] คำถามในหมวด${name} ข้อที่ ${itemIdx + 1}?`,
        answer: `คำตอบสำหรับข้อที่ ${itemIdx + 1} ในหมวด **${name}** เพื่อทดสอบการแสดงผลและการค้นหาเมื่อมีคำถามมากกว่า 100 ข้อ`,
        sortOrder: itemIdx,
        updatedAt: BASE_TIME,
      })),
    })),
    updatedAt: BASE_TIME,
  };
}

export function createEmptyCategoryFixture(): CamperFaqResponse {
  return {
    categories: [
      {
        id: "77777777-7777-4777-8777-000000000001",
        name: "เกี่ยวกับค่าย",
        sortOrder: 0,
        faqs: [
          {
            id: "77777777-7777-4777-8777-100000000001",
            question: "ค่ายลานเกียร์ คืออะไร?",
            answer: "ค่ายแนะแนวคณะวิศวกรรมศาสตร์ จุฬาลงกรณ์มหาวิทยาลัย",
            sortOrder: 0,
            updatedAt: BASE_TIME,
          },
        ],
      },
      {
        id: "77777777-7777-4777-8777-000000000002",
        name: "หมวดหมู่ที่ยังไม่มีคำถาม",
        sortOrder: 1,
        faqs: [],
      },
    ],
    updatedAt: BASE_TIME,
  };
}

export const MOCK_EMPTY_FAQ_RESPONSE: CamperFaqResponse = {
  categories: [],
  updatedAt: null,
};

export const MOCK_LONG_ANSWERS_FAQ_RESPONSE: CamperFaqResponse = {
  categories: [
    {
      id: "88888888-8888-4888-8888-000000000001",
      name: "ทดสอบข้อความยาวและความปลอดภัย",
      sortOrder: 0,
      faqs: [
        {
          id: "88888888-8888-4888-8888-100000000001",
          question:
            "คำถามที่ยาวมากเพื่อทดสอบการตัดบรรทัดบนหน้าจอมือถือขนาดเล็กโดยไม่ทำให้เลย์เอาต์พังหรือล้นขอบขวาของหน้าจอใช่ไหมครับ?",
          answer:
            "คำตอบแบบหลายย่อหน้าพร้อมลิงก์ยาวและโค้ดทดสอบความปลอดภัย:\n\n- ข้อควรระวัง: <script>alert('xss')</script> และ <img src=x onerror=alert(1)> ต้องแสดงเป็นข้อความธรรมดาเท่านั้น\n- ลิงก์ที่ปลอดภัย: https://larngear.org/register/2026/very-long-unbroken-segment-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\n- ลิงก์อันตรายต้องไม่คลิกได้: javascript:alert(1)\n\nขอบคุณน้อง ๆ ทุกคนที่ตั้งใจเตรียมตัวมาร่วมค่าย **ลานเกียร์ครั้งที่ 26** นะครับ!",
          sortOrder: 0,
          updatedAt: BASE_TIME,
        },
      ],
    },
  ],
  updatedAt: BASE_TIME,
};
