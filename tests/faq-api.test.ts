import assert from "node:assert/strict";
import test from "node:test";
import { FAQ_RULES } from "@/config/faq-rules";
import {
  fetchPublishedFaqs,
  groupPublishedFaqs,
  sanitizeFaqAnswer,
  validateFaqSearchQuery,
  type FaqPublicRow,
} from "@/lib/faq/faq";

test("sanitizeFaqAnswer strips scripts, styles, HTML tags, and unsafe schemes while preserving Thai text and newlines", () => {
  const dirty =
    'สวัสดีครับ\r\n<script>alert("xss")</script><b>กรุณานำบัตรประชาชน</b><style>body{display:none}</style>\nคลิก javascript:alert(1) ได้เลย';
  const clean = sanitizeFaqAnswer(dirty);

  assert.equal(clean.includes("<script"), false);
  assert.equal(clean.includes("<style"), false);
  assert.equal(clean.includes("<b>"), false);
  assert.equal(clean.includes("javascript:"), false);
  assert.equal(clean, "สวัสดีครับ\nกรุณานำบัตรประชาชน\nคลิก alert(1) ได้เลย");

  // Preserves normal < / > comparisons and angle-bracketed email addresses
  assert.equal(
    sanitizeFaqAnswer("ส่วนสูง < 150 ซม. หรือ > 190 ซม."),
    "ส่วนสูง < 150 ซม. หรือ > 190 ซม.",
  );
  assert.equal(
    sanitizeFaqAnswer("ติดต่อ <camp@example.com> ได้เลย"),
    "ติดต่อ <camp@example.com> ได้เลย",
  );
});

test("validateFaqSearchQuery handles blank, valid, and over-length queries", () => {
  assert.deepEqual(validateFaqSearchQuery(null), { ok: true, value: null });
  assert.deepEqual(validateFaqSearchQuery("   \u200B  "), {
    ok: true,
    value: null,
  });
  assert.deepEqual(validateFaqSearchQuery("  ลงทะเบียน  "), {
    ok: true,
    value: "ลงทะเบียน",
  });

  const tooLong = validateFaqSearchQuery(
    "ก".repeat(FAQ_RULES.searchQueryMax + 1),
  );
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) assert.ok(tooLong.details.q);
});

test("groupPublishedFaqs groups in admin sort order, computes latest updatedAt, and filters Thai/Latin keywords", () => {
  const rows: Array<FaqPublicRow> = [
    {
      id: "faq-2",
      category_id: "cat-b",
      category_name: "การเดินทาง",
      category_sort_order: 2,
      question: "เดินทางด้วย BTS ลงสถานีไหน?",
      answer: "ลงสถานีสยามหรือสามย่านครับ",
      sort_order: 1,
      updated_at: "2026-12-12T08:00:00.000Z",
    },
    {
      id: "faq-1",
      category_id: "cat-a",
      category_name: "ทั่วไป",
      category_sort_order: 0,
      question: "เข้าค่ายกี่โมง?",
      answer: "ลงทะเบียน 08:00 น. <img src=x onerror=alert(1)>",
      sort_order: 0,
      updated_at: "2026-12-12T12:30:00.000Z",
    },
    {
      id: "faq-3",
      category_id: "cat-a",
      category_name: "ทั่วไป",
      category_sort_order: 0,
      question: "มีอาหารเจไหม?",
      answer: "มีจัดเตรียมไว้ให้ครับ",
      sort_order: 1,
      updated_at: "2026-12-12T09:00:00.000Z",
    },
  ];

  const all = groupPublishedFaqs(rows);
  assert.equal(all.categories.length, 2);
  assert.equal(all.categories[0].id, "cat-a");
  assert.equal(
    all.categories[0].faqs.map((f) => f.id).join(","),
    "faq-1,faq-3",
  );
  assert.equal(all.categories[0].faqs[0].answer, "ลงทะเบียน 08:00 น.");
  assert.equal(all.updatedAt, "2026-12-12T12:30:00.000Z");

  // Case-insensitive Latin filter omits non-matching category
  const filteredLatin = groupPublishedFaqs(rows, "bts");
  assert.equal(filteredLatin.categories.length, 1);
  assert.equal(filteredLatin.categories[0].id, "cat-b");
  assert.equal(filteredLatin.updatedAt, "2026-12-12T08:00:00.000Z");

  // Thai keyword filter
  const filteredThai = groupPublishedFaqs(rows, "อาหารเจ");
  assert.equal(filteredThai.categories.length, 1);
  assert.equal(filteredThai.categories[0].faqs[0].id, "faq-3");

  // No match returns empty list and null updatedAt
  const empty = groupPublishedFaqs(rows, "ไม่มีคำนี้");
  assert.deepEqual(empty, { categories: [], updatedAt: null });
});

test("fetchPublishedFaqs queries published active faqs joined with active faq_categories", async () => {
  let tableQueried = "";
  const eqFilters: Array<[string, unknown]> = [];
  const isFilters: Array<[string, unknown]> = [];
  const orders: Array<string> = [];
  const fakeDb = {
    from(table: string) {
      tableQueried = table;
      return {
        select() {
          const chain = {
            eq(col: string, val: unknown) {
              eqFilters.push([col, val]);
              return chain;
            },
            is(col: string, val: unknown) {
              isFilters.push([col, val]);
              return chain;
            },
            order(column: string) {
              orders.push(column);
              if (orders.length === 2) {
                return Promise.resolve({
                  data: [
                    {
                      id: "faq-1",
                      category_id: "cat-1",
                      question: "Q1",
                      answer: "ส่วนสูง < 150 ซม. หรือ > 190 ซม.",
                      sort_order: 0,
                      updated_at: "2026-12-12T10:00:00.000Z",
                      category: { id: "cat-1", name: "ทั่วไป", sort_order: 0 },
                    },
                  ],
                  error: null,
                });
              }
              return chain;
            },
          };
          return chain;
        },
      };
    },
  };

  const result = await fetchPublishedFaqs(null, fakeDb as never);
  assert.equal(tableQueried, "faqs");
  assert.deepEqual(eqFilters, [["is_published", true]]);
  assert.deepEqual(isFilters, [
    ["deleted_at", null],
    ["faq_categories.deleted_at", null],
  ]);
  assert.deepEqual(orders, ["sort_order", "id"]);
  assert.equal(result.categories.length, 1);
  assert.equal(
    result.categories[0].faqs[0].answer,
    "ส่วนสูง < 150 ซม. หรือ > 190 ซม.",
  );
});
