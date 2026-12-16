import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { shouldRetryFaqQuery } from "@/hooks/useFaq";
import {
  getMockCamperFaqsForMode,
  isFaqMockFlag,
  mockFaqApi,
  resetMockFaqState,
} from "@/mocks/faq/mock";
import {
  FaqApiError,
  getFaqErrorMessage,
  getFaqFieldErrors,
} from "@/types/faq";

beforeEach(() => {
  resetMockFaqState();
});

test("isFaqMockFlag accepts only allowlisted modes and rejects unknown flags", () => {
  assert.equal(isFaqMockFlag("true"), true);
  assert.equal(isFaqMockFlag("normal"), true);
  assert.equal(isFaqMockFlag("many_categories"), true);
  assert.equal(isFaqMockFlag("hundred_plus"), true);
  assert.equal(isFaqMockFlag("empty_category"), true);
  assert.equal(isFaqMockFlag("empty"), true);
  assert.equal(isFaqMockFlag("long_answers"), true);
  assert.equal(isFaqMockFlag("error"), true);
  assert.equal(isFaqMockFlag("category_not_empty"), true);
  assert.equal(isFaqMockFlag("false"), false);
  assert.equal(isFaqMockFlag(undefined), false);
  assert.equal(isFaqMockFlag("typo"), false);
});

test("mock FAQ fixtures cover every required state including 100+ FAQs and error", () => {
  const normal = getMockCamperFaqsForMode("normal");
  assert.equal(normal.categories.length, 3);

  const many = getMockCamperFaqsForMode("many_categories");
  assert.ok(many.categories.length >= 10);

  const hundredPlus = getMockCamperFaqsForMode("hundred_plus");
  const totalCount = hundredPlus.categories.reduce(
    (sum, cat) => sum + cat.faqs.length,
    0,
  );
  assert.ok(totalCount >= 100);

  const emptyCat = getMockCamperFaqsForMode("empty_category");
  assert.ok(emptyCat.categories.some((c) => c.faqs.length === 0));

  const empty = getMockCamperFaqsForMode("empty");
  assert.equal(empty.categories.length, 0);
  assert.equal(empty.updatedAt, null);

  const longAnswers = getMockCamperFaqsForMode("long_answers");
  assert.ok(longAnswers.categories[0].faqs[0].answer.includes("<script>"));

  assert.throws(
    () => getMockCamperFaqsForMode("error"),
    (err: unknown) =>
      err instanceof FaqApiError && err.code === "INTERNAL_ERROR",
  );
});

test("mockFaqApi supports full Admin CRUD, CATEGORY_NOT_EMPTY, soft delete/restore, and reorder", async () => {
  const categories = await mockFaqApi.adminListCategories();
  assert.equal(categories.length, 3);

  // Deleting a category with FAQs throws 409 CATEGORY_NOT_EMPTY
  await assert.rejects(
    () => mockFaqApi.adminDeleteCategory(categories[0].id),
    (err: unknown) =>
      err instanceof FaqApiError &&
      err.code === "CATEGORY_NOT_EMPTY" &&
      err.status === 409,
  );

  // Creating a duplicate category throws 400 VALIDATION_ERROR on name
  await assert.rejects(
    () => mockFaqApi.adminCreateCategory({ name: categories[0].name }),
    (err: unknown) =>
      err instanceof FaqApiError &&
      err.code === "VALIDATION_ERROR" &&
      Boolean(getFaqFieldErrors(err).name),
  );

  // Create empty category, create FAQ inside, delete FAQ, restore FAQ, then delete both
  const createdCat = await mockFaqApi.adminCreateCategory({
    name: "หมวดหมู่ทดสอบ",
  });
  const createdFaq = await mockFaqApi.adminCreateFaq({
    categoryId: createdCat.id,
    question: "คำถามทดสอบ?",
    answer: "คำตอบทดสอบ",
    isPublished: true,
  });
  assert.equal(createdFaq.isPublished, true);

  await mockFaqApi.adminDeleteFaq(createdFaq.id);
  const restored = await mockFaqApi.adminRestoreFaq(createdFaq.id);
  assert.equal(restored.deletedAt, null);

  await mockFaqApi.adminDeleteFaq(createdFaq.id);
  await mockFaqApi.adminDeleteCategory(createdCat.id);

  // Reorder categories
  const activeCats = await mockFaqApi.adminListCategories();
  const reversed = activeCats.map((c) => c.id).reverse();
  await mockFaqApi.adminReorder({ target: "categories", ids: reversed });
  const afterReorder = await mockFaqApi.adminListCategories();
  assert.deepEqual(
    afterReorder.map((c) => c.id),
    reversed,
  );
});

test("error helpers and query retry policy handle 4xx and 5xx cleanly", () => {
  const validationErr = new FaqApiError("VALIDATION_ERROR", 400, "bad", {
    question: "กรุณากรอกคำถาม",
  });
  assert.equal(shouldRetryFaqQuery(0, validationErr), false);
  assert.equal(getFaqFieldErrors(validationErr).question, "กรุณากรอกคำถาม");

  const catErr = new FaqApiError("CATEGORY_NOT_EMPTY", 409);
  assert.ok(getFaqErrorMessage(catErr).includes("หมวดหมู่"));
  assert.ok(getFaqFieldErrors(catErr).categoryId);

  const serverErr = new FaqApiError("INTERNAL_ERROR", 500);
  assert.equal(shouldRetryFaqQuery(0, serverErr), true);
  assert.equal(shouldRetryFaqQuery(1, serverErr), false);
});
