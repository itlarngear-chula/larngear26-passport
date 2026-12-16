import assert from "node:assert/strict";
import test from "node:test";
import {
  buildFaqHash,
  parseFaqHash,
  resolveFaqLocation,
  searchFaqs,
} from "@/app/(camper)/faq/faq-view";
import type { FaqCategoryGroup, FaqItem } from "@/types/faq";

const faq = (id: string, question: string, answer: string): FaqItem => ({
  id,
  question,
  answer,
  sortOrder: 0,
  updatedAt: "2026-12-16T10:00:00.000Z",
});

// Ids are deliberately out of alphabetical order: order comes from the API.
const CATEGORIES: ReadonlyArray<FaqCategoryGroup> = [
  {
    id: "c2",
    name: "การเดินทาง",
    sortOrder: 0,
    faqs: [
      faq("f3", "เดินทางยังไง?", "ลง MRT สามย่าน"),
      faq("f1", "มีที่จอดรถไหม?", "ไม่มีครับ"),
    ],
  },
  {
    id: "c1",
    name: "อุปกรณ์",
    sortOrder: 1,
    faqs: [faq("f2", "ต้องเตรียมอะไร?", "บัตรนักเรียน")],
  },
];

const ids = (categories: ReadonlyArray<FaqCategoryGroup>) =>
  categories.map((c) => c.faqs.map((f) => f.id));

test("FAQ hash round-trips every kind of selection", () => {
  const cases = [
    ["", { categoryId: null, faqId: null }],
    ["#category-c1", { categoryId: "c1", faqId: null }],
    ["#faq-f1", { categoryId: null, faqId: "f1" }],
    ["#category-c1/faq-f2", { categoryId: "c1", faqId: "f2" }],
  ] as const;
  for (const [hash, location] of cases) {
    assert.deepEqual(parseFaqHash(hash), location);
    assert.equal(buildFaqHash(location), hash);
  }
});

test("parseFaqHash ignores unrelated or malformed hashes", () => {
  for (const hash of [
    "#",
    "#top",
    "#category-",
    "#category-a/b",
    "#%E0%A4%A",
  ]) {
    assert.deepEqual(parseFaqHash(hash), { categoryId: null, faqId: null });
  }
});

test("resolveFaqLocation drops unknown ids and follows a moved FAQ", () => {
  const resolve = (categoryId: string | null, faqId: string | null) =>
    resolveFaqLocation(CATEGORIES, { categoryId, faqId });

  assert.deepEqual(resolve("c1", "f2"), { categoryId: "c1", faqId: "f2" });
  assert.deepEqual(resolve(null, "f2"), { categoryId: null, faqId: "f2" });
  assert.deepEqual(resolve("gone", null), { categoryId: null, faqId: null });
  assert.deepEqual(resolve("c1", "gone"), { categoryId: "c1", faqId: null });
  assert.deepEqual(resolve("c2", "f2"), { categoryId: "c1", faqId: "f2" });
});

test("searchFaqs matches question, answer and category name", () => {
  assert.deepEqual(ids(searchFaqs(CATEGORIES, "จอดรถ")), [["f1"], []]);
  assert.deepEqual(ids(searchFaqs(CATEGORIES, " mrt ")), [["f3"], []]);
  assert.deepEqual(ids(searchFaqs(CATEGORIES, "อุปกรณ์")), [[], ["f2"]]);
  assert.deepEqual(ids(searchFaqs(CATEGORIES, "ไม่มีคำนี้")), [[], []]);
});

test("searchFaqs keeps API order and restores the full list when cleared", () => {
  assert.deepEqual(ids(searchFaqs(CATEGORIES, "การเดินทาง")), [
    ["f3", "f1"],
    [],
  ]);
  assert.equal(searchFaqs(CATEGORIES, ""), CATEGORIES);
  assert.equal(searchFaqs(CATEGORIES, "   "), CATEGORIES);
});
