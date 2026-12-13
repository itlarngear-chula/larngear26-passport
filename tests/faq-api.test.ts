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

test("fetchPublishedFaqs queries faqs_public with deterministic ordering", async () => {
  let tableQueried = "";
  const orders: Array<string> = [];
  const fakeDb = {
    from(table: string) {
      tableQueried = table;
      return {
        select() {
          const chain = {
            order(column: string) {
              orders.push(column);
              if (orders.length === 4) {
                return Promise.resolve({ data: [], error: null });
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
  assert.equal(tableQueried, "faqs_public");
  assert.deepEqual(orders, [
    "category_sort_order",
    "category_id",
    "sort_order",
    "id",
  ]);
  assert.deepEqual(result, { categories: [], updatedAt: null });
});
