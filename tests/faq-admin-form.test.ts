import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  adminErrorMessage,
  changedFields,
  moveItem,
  normalizeText,
  serverFieldErrors,
  validateCategoryName,
  validateFaq,
  type FaqDraft,
} from "@/components/faq/admin/admin-faq-form";
import { FAQ_RULES } from "@/config/faq-rules";
import { FaqApiError, type AdminFaqItem } from "@/types/faq";

const faq: AdminFaqItem = {
  id: "faq-1",
  categoryId: "cat-1",
  question: "Question",
  answer: "Line 1\nLine 2",
  sortOrder: 0,
  isPublished: false,
  createdAt: "2026-12-12T10:00:00.000Z",
  updatedAt: "2026-12-12T10:00:00.000Z",
  updatedBy: null,
  deletedAt: null,
  deletedBy: null,
};
const draft: FaqDraft = {
  categoryId: faq.categoryId,
  question: faq.question,
  answer: faq.answer,
  isPublished: faq.isPublished,
};

describe("admin FAQ validation", () => {
  it("accepts text at the limit and rejects one character more", () => {
    const atLimit = {
      ...draft,
      question: "ก".repeat(FAQ_RULES.questionMax),
      answer: "ก".repeat(FAQ_RULES.answerMax),
    };
    assert.deepEqual(validateFaq(atLimit), {});
    assert.deepEqual(
      Object.keys(
        validateFaq({
          ...atLimit,
          question: `${atLimit.question}ก`,
          answer: `${atLimit.answer}ก`,
        }),
      ),
      ["question", "answer"],
    );
    assert.equal(
      validateCategoryName("ก".repeat(FAQ_RULES.categoryNameMax)),
      undefined,
    );
    assert.ok(validateCategoryName("ก".repeat(FAQ_RULES.categoryNameMax + 1)));
  });

  it("requires every field and treats blank text as empty", () => {
    assert.deepEqual(
      Object.keys(
        validateFaq({
          categoryId: "",
          question: "  ",
          answer: "\n​\n",
          isPublished: true,
        }),
      ),
      ["categoryId", "question", "answer"],
    );
    assert.ok(validateCategoryName(" "));
  });

  it("measures the text as it is stored", () => {
    assert.equal(normalizeText("  a\r\nb\rc \n"), "a\nb\nc");
    const padded = `${"a".repeat(FAQ_RULES.questionMax)}   `;
    assert.deepEqual(validateFaq({ ...draft, question: padded }), {});
  });
});

describe("changedFields", () => {
  it("sends nothing when only outer spaces or line breaks differ", () => {
    assert.deepEqual(
      changedFields(faq, { ...draft, answer: " Line 1\r\nLine 2 " }),
      {},
    );
  });

  it("sends only the fields that changed", () => {
    assert.deepEqual(
      changedFields(faq, { ...draft, question: "New ", isPublished: true }),
      { question: "New", isPublished: true },
    );
    assert.deepEqual(changedFields(faq, { ...draft, categoryId: "cat-2" }), {
      categoryId: "cat-2",
    });
  });
});

describe("moveItem", () => {
  it("swaps neighbours without changing the original", () => {
    const ids = ["a", "b", "c"];
    assert.deepEqual(moveItem(ids, 1, -1), ["b", "a", "c"]);
    assert.deepEqual(moveItem(ids, 1, 1), ["a", "c", "b"]);
    assert.deepEqual(ids, ["a", "b", "c"]);
  });

  it("keeps the order at either end", () => {
    assert.deepEqual(moveItem(["a", "b"], 0, -1), ["a", "b"]);
    assert.deepEqual(moveItem(["a", "b"], 1, 1), ["a", "b"]);
  });
});

describe("admin FAQ errors", () => {
  it("maps API field details to Thai field messages", () => {
    const error = new FaqApiError("VALIDATION_ERROR", 400, "Invalid", {
      name: "Name is already used",
    });
    assert.match(serverFieldErrors(error).name, /ซ้ำ/);
    assert.equal(adminErrorMessage(error), serverFieldErrors(error).name);
  });

  it("explains a category that is not empty", () => {
    const error = new FaqApiError("CATEGORY_NOT_EMPTY", 409);
    assert.deepEqual(serverFieldErrors(error), {});
    assert.match(adminErrorMessage(error), /ย้ายหรือลบคำถามก่อน/);
  });

  it("does not talk about loading when saving fails", () => {
    assert.doesNotMatch(
      adminErrorMessage(new FaqApiError("INTERNAL_ERROR", 500)),
      /โหลด/,
    );
  });
});
