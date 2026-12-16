import {
  FaqApiError,
  type AdminCreateCategoryRequest,
  type AdminCreateFaqRequest,
  type AdminFaqCategory,
  type AdminFaqItem,
  type AdminFaqListQuery,
  type AdminFaqListResponse,
  type AdminReorderRequest,
  type AdminRestoreFaqRequest,
  type AdminUpdateCategoryRequest,
  type AdminUpdateFaqRequest,
  type CamperFaqResponse,
} from "@/types/faq";
import {
  MOCK_EMPTY_FAQ_RESPONSE,
  MOCK_FAQ_CATEGORIES,
  MOCK_FAQ_ITEMS,
  MOCK_LONG_ANSWERS_FAQ_RESPONSE,
  createEmptyCategoryFixture,
  createHundredPlusFaqsFixture,
  createManyCategoriesFixture,
  groupPublishedFaqs,
} from "./fixtures";

/**
 * Mock FAQ backend controlled by `NEXT_PUBLIC_FAQ_MOCK` (never active in production):
 *   "true" | "normal"      -> standard Larngear 26 FAQs
 *   "many_categories"      -> 10 categories for horizontal scrolling
 *   "hundred_plus"         -> 108 FAQs across 6 categories
 *   "empty_category"       -> includes an empty category tab
 *   "empty"                -> zero FAQs at all
 *   "long_answers"         -> long strings + XSS safety payloads
 *   "error"                -> simulates 500 INTERNAL_ERROR
 *   "category_not_empty"   -> normal list, delete category always throws 409 CATEGORY_NOT_EMPTY
 */
const MOCK_FLAG = process.env.NEXT_PUBLIC_FAQ_MOCK;
const LATENCY_MS = 120;
const MOCK_ADMIN_ID = "44444444-4444-4444-8444-444444444444";

const VALID_MOCK_MODES = new Set([
  "true",
  "normal",
  "many_categories",
  "hundred_plus",
  "empty_category",
  "empty",
  "long_answers",
  "error",
  "category_not_empty",
]);

export function isFaqMockFlag(flag: string | undefined): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    typeof flag === "string" &&
    VALID_MOCK_MODES.has(flag)
  );
}

export const isFaqMock = isFaqMockFlag(MOCK_FLAG);

interface MockFaqStore {
  categories: Array<AdminFaqCategory>;
  items: Array<AdminFaqItem>;
  seq: number;
}

function createInitialStore(): MockFaqStore {
  return {
    categories: MOCK_FAQ_CATEGORIES.map((c) => ({ ...c })),
    items: MOCK_FAQ_ITEMS.map((i) => ({ ...i })),
    seq: 100,
  };
}

let store = createInitialStore();

export function resetMockFaqState(): void {
  store = createInitialStore();
}

const delay = () =>
  new Promise<void>((resolve) => setTimeout(resolve, LATENCY_MS));

function nextUuid(prefix: string): string {
  store.seq += 1;
  return `${prefix}-${String(store.seq).padStart(12, "0")}`;
}

export function getMockCamperFaqsForMode(
  mode: string | undefined,
  q?: string,
): CamperFaqResponse {
  if (mode === "error") {
    throw new FaqApiError("INTERNAL_ERROR", 500, "Mock FAQ API error");
  }
  if (mode === "empty") {
    return MOCK_EMPTY_FAQ_RESPONSE;
  }

  let base: CamperFaqResponse;
  if (mode === "many_categories") {
    base = createManyCategoriesFixture();
  } else if (mode === "hundred_plus") {
    base = createHundredPlusFaqsFixture();
  } else if (mode === "empty_category") {
    base = createEmptyCategoryFixture();
  } else if (mode === "long_answers") {
    base = MOCK_LONG_ANSWERS_FAQ_RESPONSE;
  } else {
    return groupPublishedFaqs(store.categories, store.items, q);
  }

  const keyword = q?.trim().toLowerCase() ?? "";
  if (!keyword) return base;

  const filteredCategories = base.categories
    .map((cat) => {
      const catMatch = cat.name.toLowerCase().includes(keyword);
      const faqs = cat.faqs.filter(
        (f) =>
          catMatch ||
          f.question.toLowerCase().includes(keyword) ||
          f.answer.toLowerCase().includes(keyword),
      );
      return { ...cat, faqs };
    })
    .filter((cat) => cat.faqs.length > 0);

  return {
    categories: filteredCategories,
    updatedAt: filteredCategories.length > 0 ? base.updatedAt : null,
  };
}

export const mockFaqApi = {
  async getFaqs(q?: string): Promise<CamperFaqResponse> {
    await delay();
    return getMockCamperFaqsForMode(MOCK_FLAG, q);
  },

  async adminListCategories(
    includeDeleted = false,
  ): Promise<Array<AdminFaqCategory>> {
    await delay();
    return store.categories
      .filter((c) => includeDeleted || c.deletedAt === null)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
      .map((c) => ({ ...c }));
  },

  async adminCreateCategory(
    payload: AdminCreateCategoryRequest,
  ): Promise<AdminFaqCategory> {
    await delay();
    const name = payload.name.trim();
    if (!name || name.length > 100) {
      throw new FaqApiError("VALIDATION_ERROR", 400, "Invalid category name", {
        name: "ชื่อหมวดหมู่ต้องมีความยาว 1-100 ตัวอักษร",
      });
    }
    const duplicate = store.categories.some(
      (c) =>
        c.deletedAt === null && c.name.toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      throw new FaqApiError("VALIDATION_ERROR", 400, "Duplicate category", {
        name: "มีชื่อหมวดหมู่นี้อยู่แล้ว",
      });
    }
    const now = new Date().toISOString();
    const maxOrder = store.categories
      .filter((c) => c.deletedAt === null)
      .reduce((max, c) => Math.max(max, c.sortOrder), -1);
    const created: AdminFaqCategory = {
      id: nextUuid("11111111-1111-4111-8111"),
      name,
      sortOrder: maxOrder + 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    store.categories.push(created);
    return { ...created };
  },

  async adminUpdateCategory(
    id: string,
    payload: AdminUpdateCategoryRequest,
  ): Promise<AdminFaqCategory> {
    await delay();
    const target = store.categories.find(
      (c) => c.id === id && c.deletedAt === null,
    );
    if (!target) {
      throw new FaqApiError("NOT_FOUND", 404, "Category not found");
    }
    const name = payload.name.trim();
    if (!name || name.length > 100) {
      throw new FaqApiError("VALIDATION_ERROR", 400, "Invalid category name", {
        name: "ชื่อหมวดหมู่ต้องมีความยาว 1-100 ตัวอักษร",
      });
    }
    const duplicate = store.categories.some(
      (c) =>
        c.id !== id &&
        c.deletedAt === null &&
        c.name.toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      throw new FaqApiError("VALIDATION_ERROR", 400, "Duplicate category", {
        name: "มีชื่อหมวดหมู่นี้อยู่แล้ว",
      });
    }
    target.name = name;
    target.updatedAt = new Date().toISOString();
    return { ...target };
  },

  async adminDeleteCategory(id: string): Promise<void> {
    await delay();
    if (MOCK_FLAG === "category_not_empty") {
      throw new FaqApiError("CATEGORY_NOT_EMPTY", 409, "Category is not empty");
    }
    const target = store.categories.find(
      (c) => c.id === id && c.deletedAt === null,
    );
    if (!target) {
      throw new FaqApiError("NOT_FOUND", 404, "Category not found");
    }
    const hasActiveFaqs = store.items.some(
      (item) => item.categoryId === id && item.deletedAt === null,
    );
    if (hasActiveFaqs) {
      throw new FaqApiError("CATEGORY_NOT_EMPTY", 409, "Category is not empty");
    }
    const now = new Date().toISOString();
    target.deletedAt = now;
    target.updatedAt = now;
  },

  async adminListFaqs(
    query: AdminFaqListQuery = {},
  ): Promise<AdminFaqListResponse> {
    await delay();
    const catOrder = new Map(store.categories.map((c) => [c.id, c.sortOrder]));
    const keyword = query.keyword?.trim().toLowerCase() ?? "";
    const filtered = store.items
      .filter((item) => {
        if (!query.includeDeleted && item.deletedAt !== null) return false;
        if (query.category && item.categoryId !== query.category) return false;
        if (query.status === "published" && !item.isPublished) return false;
        if (query.status === "hidden" && item.isPublished) return false;
        if (
          keyword &&
          !item.question.toLowerCase().includes(keyword) &&
          !item.answer.toLowerCase().includes(keyword)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const catDiff =
          (catOrder.get(a.categoryId) ?? 999) -
          (catOrder.get(b.categoryId) ?? 999);
        if (catDiff !== 0) return catDiff;
        return a.sortOrder - b.sortOrder || a.id.localeCompare(b.id);
      });

    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const offset = query.cursor ? Number(query.cursor) || 0 : 0;
    const page = filtered.slice(offset, offset + limit).map((i) => ({ ...i }));
    const nextCursor =
      offset + limit < filtered.length ? String(offset + limit) : null;

    return { items: page, nextCursor };
  },

  async adminCreateFaq(payload: AdminCreateFaqRequest): Promise<AdminFaqItem> {
    await delay();
    const details: Record<string, string> = {};
    const categoryExists = store.categories.some(
      (c) => c.id === payload.categoryId && c.deletedAt === null,
    );
    if (!categoryExists) {
      details.categoryId = "ไม่พบหมวดหมู่ที่เลือก";
    }
    const question = payload.question.trim();
    if (!question || question.length > 300) {
      details.question = "คำถามต้องมีความยาว 1-300 ตัวอักษร";
    }
    const answer = payload.answer.trim();
    if (!answer || answer.length > 5000) {
      details.answer = "คำตอบต้องมีความยาว 1-5000 ตัวอักษร";
    }
    if (Object.keys(details).length > 0) {
      throw new FaqApiError("VALIDATION_ERROR", 400, "Invalid FAQ", details);
    }

    const maxOrder = store.items
      .filter(
        (i) => i.categoryId === payload.categoryId && i.deletedAt === null,
      )
      .reduce((max, i) => Math.max(max, i.sortOrder), -1);
    const now = new Date().toISOString();
    const created: AdminFaqItem = {
      id: nextUuid("22222222-2222-4222-8222"),
      categoryId: payload.categoryId,
      question,
      answer,
      sortOrder: maxOrder + 1,
      isPublished: payload.isPublished ?? false,
      createdAt: now,
      updatedAt: now,
      updatedBy: MOCK_ADMIN_ID,
      deletedAt: null,
      deletedBy: null,
    };
    store.items.push(created);
    return { ...created };
  },

  async adminUpdateFaq(
    id: string,
    payload: AdminUpdateFaqRequest,
  ): Promise<AdminFaqItem> {
    await delay();
    const target = store.items.find((i) => i.id === id && i.deletedAt === null);
    if (!target) {
      throw new FaqApiError("NOT_FOUND", 404, "FAQ not found");
    }
    const details: Record<string, string> = {};
    if (payload.categoryId !== undefined) {
      const validCat = store.categories.some(
        (c) => c.id === payload.categoryId && c.deletedAt === null,
      );
      if (!validCat) details.categoryId = "ไม่พบหมวดหมู่ที่เลือก";
    }
    if (payload.question !== undefined) {
      const q = payload.question.trim();
      if (!q || q.length > 300) {
        details.question = "คำถามต้องมีความยาว 1-300 ตัวอักษร";
      }
    }
    if (payload.answer !== undefined) {
      const a = payload.answer.trim();
      if (!a || a.length > 5000) {
        details.answer = "คำตอบต้องมีความยาว 1-5000 ตัวอักษร";
      }
    }
    if (Object.keys(details).length > 0) {
      throw new FaqApiError("VALIDATION_ERROR", 400, "Invalid FAQ", details);
    }

    if (
      payload.categoryId !== undefined &&
      payload.categoryId !== target.categoryId
    ) {
      const maxOrder = store.items
        .filter(
          (i) => i.categoryId === payload.categoryId && i.deletedAt === null,
        )
        .reduce((max, i) => Math.max(max, i.sortOrder), -1);
      target.categoryId = payload.categoryId;
      target.sortOrder = maxOrder + 1;
    }
    if (payload.question !== undefined) {
      target.question = payload.question.trim();
    }
    if (payload.answer !== undefined) {
      target.answer = payload.answer.trim();
    }
    if (payload.isPublished !== undefined) {
      target.isPublished = payload.isPublished;
    }
    target.updatedAt = new Date().toISOString();
    target.updatedBy = MOCK_ADMIN_ID;
    return { ...target };
  },

  async adminDeleteFaq(id: string): Promise<void> {
    await delay();
    const target = store.items.find((i) => i.id === id && i.deletedAt === null);
    if (!target) {
      throw new FaqApiError("NOT_FOUND", 404, "FAQ not found");
    }
    const now = new Date().toISOString();
    target.deletedAt = now;
    target.deletedBy = MOCK_ADMIN_ID;
    target.updatedAt = now;
    target.updatedBy = MOCK_ADMIN_ID;
  },

  async adminRestoreFaq(
    id: string,
    payload?: AdminRestoreFaqRequest,
  ): Promise<AdminFaqItem> {
    await delay();
    const target = store.items.find((i) => i.id === id && i.deletedAt !== null);
    if (!target) {
      throw new FaqApiError("NOT_FOUND", 404, "Deleted FAQ not found");
    }
    const nextCategoryId = payload?.categoryId ?? target.categoryId;
    const validCat = store.categories.some(
      (c) => c.id === nextCategoryId && c.deletedAt === null,
    );
    if (!validCat) {
      throw new FaqApiError("VALIDATION_ERROR", 400, "Invalid category", {
        categoryId: "หมวดหมู่เดิมถูกลบแล้ว กรุณาเลือกหมวดหมู่ใหม่",
      });
    }
    const maxOrder = store.items
      .filter((i) => i.categoryId === nextCategoryId && i.deletedAt === null)
      .reduce((max, i) => Math.max(max, i.sortOrder), -1);
    target.categoryId = nextCategoryId;
    target.sortOrder = maxOrder + 1;
    target.deletedAt = null;
    target.deletedBy = null;
    target.updatedAt = new Date().toISOString();
    target.updatedBy = MOCK_ADMIN_ID;
    return { ...target };
  },

  async adminReorder(payload: AdminReorderRequest): Promise<void> {
    await delay();
    if (payload.target === "categories") {
      const activeIds = store.categories
        .filter((c) => c.deletedAt === null)
        .map((c) => c.id);
      const uniqueInput = new Set(payload.ids);
      if (
        uniqueInput.size !== activeIds.length ||
        !activeIds.every((id) => uniqueInput.has(id))
      ) {
        throw new FaqApiError("VALIDATION_ERROR", 400, "Invalid category ids", {
          ids: "รายการหมวดหมู่ไม่ครบถ้วน กรุณารีเฟรชแล้วลองใหม่",
        });
      }
      payload.ids.forEach((id, index) => {
        const cat = store.categories.find((c) => c.id === id);
        if (cat) cat.sortOrder = index;
      });
      return;
    }

    const activeFaqIds = store.items
      .filter(
        (i) => i.categoryId === payload.categoryId && i.deletedAt === null,
      )
      .map((i) => i.id);
    const uniqueInput = new Set(payload.ids);
    if (
      uniqueInput.size !== activeFaqIds.length ||
      !activeFaqIds.every((id) => uniqueInput.has(id))
    ) {
      throw new FaqApiError("VALIDATION_ERROR", 400, "Invalid FAQ ids", {
        ids: "รายการคำถามไม่ครบถ้วน กรุณารีเฟรชแล้วลองใหม่",
      });
    }
    payload.ids.forEach((id, index) => {
      const item = store.items.find((i) => i.id === id);
      if (item) item.sortOrder = index;
    });
  },
};
