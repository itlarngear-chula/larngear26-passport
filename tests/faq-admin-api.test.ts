import assert from "node:assert/strict";
import test from "node:test";
import { FAQ_RULES } from "@/config/faq-rules";
import {
  deleteAdminFaqCategory,
  parseAdminFaqListFilters,
  reorderAdminFaqItems,
  restoreAdminFaq,
  softDeleteAdminFaq,
  validateCreateCategory,
  validateCreateFaq,
  validateReorderInput,
  validateUpdateFaq,
} from "@/lib/faq/admin";

const CAT_ID_1 = "11111111-1111-4111-8111-111111111101";
const CAT_ID_2 = "11111111-1111-4111-8111-111111111102";
const FAQ_ID_1 = "22222222-2222-4222-8222-222222222201";
const FAQ_ID_2 = "22222222-2222-4222-8222-222222222202";
const ADMIN_ID = "33333333-3333-4333-8333-333333333301";

test("validateCreateCategory validates name, length, Unicode blanks, and unknown fields", () => {
  assert.deepEqual(
    validateCreateCategory({ name: "  อุปกรณ์  ", sortOrder: 2 }),
    { ok: true, value: { name: "อุปกรณ์", sortOrder: 2 } },
  );

  const blank = validateCreateCategory({ name: " \u200B " });
  assert.equal(blank.ok, false);
  if (!blank.ok) assert.ok(blank.details.name);

  const overLength = validateCreateCategory({
    name: "ก".repeat(FAQ_RULES.categoryNameMax + 1),
  });
  assert.equal(overLength.ok, false);

  const unknownField = validateCreateCategory({ name: "Ok", extra: true });
  assert.equal(unknownField.ok, false);
  if (!unknownField.ok) assert.ok(unknownField.details.extra);
});

test("validateCreateFaq and validateUpdateFaq sanitize answers and enforce limits", () => {
  const created = validateCreateFaq({
    categoryId: CAT_ID_1,
    question: "  ต้องเอาอะไรไปบ้าง? ",
    answer: "<script>alert(1)</script>นำบัตรประชาชนไปด้วยครับ",
    isPublished: true,
  });
  assert.equal(created.ok, true);
  if (created.ok) {
    assert.equal(created.value.question, "ต้องเอาอะไรไปบ้าง?");
    assert.equal(created.value.answer, "นำบัตรประชาชนไปด้วยครับ");
    assert.equal(created.value.isPublished, true);
  }

  const badUpdate = validateUpdateFaq({});
  assert.equal(badUpdate.ok, false);

  const publishToggle = validateUpdateFaq({ isPublished: false });
  assert.deepEqual(publishToggle, { ok: true, value: { isPublished: false } });
});

test("validateReorderInput rejects duplicates, empty arrays, and missing categoryId for faqs", () => {
  const dup = validateReorderInput({
    target: "categories",
    ids: [CAT_ID_1, CAT_ID_1],
  });
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.ok(dup.details.ids);

  const missingCat = validateReorderInput({
    target: "faqs",
    ids: [FAQ_ID_1],
  });
  assert.equal(missingCat.ok, false);
  if (!missingCat.ok) assert.ok(missingCat.details.categoryId);

  const valid = validateReorderInput({
    target: "faqs",
    categoryId: CAT_ID_1,
    ids: [FAQ_ID_2, FAQ_ID_1],
  });
  assert.deepEqual(valid, {
    ok: true,
    value: { target: "faqs", categoryId: CAT_ID_1, ids: [FAQ_ID_2, FAQ_ID_1] },
  });
});

test("parseAdminFaqListFilters parses defaults and rejects invalid filters", () => {
  const defaults = parseAdminFaqListFilters(new URLSearchParams());
  assert.deepEqual(defaults, {
    ok: true,
    value: {
      categoryId: null,
      status: "all",
      q: null,
      includeDeleted: false,
      limit: FAQ_RULES.adminListDefaultLimit,
      offset: 0,
    },
  });

  const invalid = parseAdminFaqListFilters(
    new URLSearchParams({
      categoryId: "not-a-uuid",
      status: "draft",
      limit: "999",
    }),
  );
  assert.equal(invalid.ok, false);
  if (!invalid.ok) {
    assert.ok(invalid.details.categoryId);
    assert.ok(invalid.details.status);
    assert.ok(invalid.details.limit);
  }
});

test("deleteAdminFaqCategory returns CATEGORY_NOT_EMPTY when active FAQs exist", async () => {
  const fakeDb = {
    from(table: string) {
      if (table === "faq_categories") {
        return {
          select() {
            return {
              eq() {
                return {
                  is() {
                    return {
                      async maybeSingle() {
                        return {
                          data: {
                            id: CAT_ID_1,
                            name: "ทั่วไป",
                            sort_order: 0,
                            created_at: "2026-12-12T00:00:00.000Z",
                            updated_at: "2026-12-12T00:00:00.000Z",
                            deleted_at: null,
                          },
                          error: null,
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      return {
        select() {
          return {
            eq() {
              return {
                async is() {
                  return { count: 2, error: null };
                },
              };
            },
          };
        },
      };
    },
  };

  const result = await deleteAdminFaqCategory(CAT_ID_1, fakeDb as never);
  assert.deepEqual(result, { ok: false, code: "CATEGORY_NOT_EMPTY" });
});

test("softDeleteAdminFaq and restoreAdminFaq record audit fields", async () => {
  const patches: Array<Record<string, unknown>> = [];
  const fakeDb = {
    from() {
      return {
        update(patch: Record<string, unknown>) {
          patches.push(patch);
          const terminal = {
            select() {
              return {
                async maybeSingle() {
                  return {
                    data: {
                      id: FAQ_ID_1,
                      category_id: CAT_ID_1,
                      question: "Q",
                      answer: "A",
                      sort_order: 0,
                      is_published: true,
                      created_at: "2026-12-12T00:00:00.000Z",
                      updated_at: "2026-12-12T01:00:00.000Z",
                      updated_by: ADMIN_ID,
                      deleted_at: patch.deleted_at ?? null,
                      deleted_by: patch.deleted_by ?? null,
                    },
                    error: null,
                  };
                },
              };
            },
          };
          return {
            eq() {
              return {
                is() {
                  return terminal;
                },
                not() {
                  return terminal;
                },
              };
            },
          };
        },
      };
    },
  };

  const deleted = await softDeleteAdminFaq(FAQ_ID_1, ADMIN_ID, fakeDb as never);
  assert.ok(deleted?.deletedAt);
  assert.equal(deleted?.deletedBy, ADMIN_ID);
  assert.equal(patches[0].deleted_by, ADMIN_ID);
  assert.equal(patches[0].updated_by, ADMIN_ID);

  const restored = await restoreAdminFaq(FAQ_ID_1, ADMIN_ID, fakeDb as never);
  assert.equal(restored?.deletedAt, null);
  assert.equal(restored?.deletedBy, null);
  assert.equal(patches[1].deleted_at, null);
  assert.equal(patches[1].deleted_by, null);
  assert.equal(patches[1].updated_by, ADMIN_ID);
});

test("reorderAdminFaqItems assigns sequential 0..n-1 sort_order values", async () => {
  const updates: Array<{ id: string; sort_order: number }> = [];
  const fakeDb = {
    from() {
      return {
        select() {
          return {
            in() {
              return {
                async is() {
                  return {
                    data: [{ id: CAT_ID_2 }, { id: CAT_ID_1 }],
                    error: null,
                  };
                },
              };
            },
          };
        },
        update(patch: { sort_order: number }) {
          return {
            eq(_col: string, id: string) {
              return {
                async is() {
                  updates.push({ id, sort_order: patch.sort_order });
                  return { error: null };
                },
              };
            },
          };
        },
      };
    },
  };

  const result = await reorderAdminFaqItems(
    { target: "categories", ids: [CAT_ID_2, CAT_ID_1] },
    ADMIN_ID,
    fakeDb as never,
  );
  assert.deepEqual(result, { ok: true, updatedCount: 2 });
  assert.deepEqual(updates, [
    { id: CAT_ID_2, sort_order: 0 },
    { id: CAT_ID_1, sort_order: 1 },
  ]);
});
