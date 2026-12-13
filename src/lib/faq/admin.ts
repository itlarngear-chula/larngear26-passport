import { FAQ_RULES } from "@/config/faq-rules";
import { authDatabase } from "@/lib/auth/session";
import {
  isUnicodeBlank,
  sanitizeFaqAnswer,
  type FaqValidationResult,
} from "@/lib/faq/faq";

export interface AdminFaqCategory {
  id: string;
  name: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface AdminFaqItem {
  id: string;
  categoryId: string;
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
  deletedAt: string | null;
  deletedBy: string | null;
}

export interface AdminFaqListResponse {
  items: Array<AdminFaqItem>;
  pagination: {
    limit: number;
    offset: number;
    total: number;
    hasMore: boolean;
    nextOffset: number | null;
  };
}

export type AdminFaqStatusFilter = "all" | "published" | "hidden";

export interface AdminFaqListFilters {
  categoryId: string | null;
  status: AdminFaqStatusFilter;
  q: string | null;
  includeDeleted: boolean;
  limit: number;
  offset: number;
}

export interface CreateCategoryInput {
  name: string;
  sortOrder?: number;
}

export interface UpdateCategoryInput {
  name?: string;
  sortOrder?: number;
}

export interface CreateFaqInput {
  categoryId: string;
  question: string;
  answer: string;
  sortOrder?: number;
  isPublished?: boolean;
}

export interface UpdateFaqInput {
  categoryId?: string;
  question?: string;
  answer?: string;
  sortOrder?: number;
  isPublished?: boolean;
}

export type ReorderFaqInput =
  | { target: "categories"; ids: Array<string> }
  | { target: "faqs"; categoryId: string; ids: Array<string> };

interface CategoryDbRow {
  id: string;
  name: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface FaqDbRow {
  id: string;
  category_id: string;
  question: string;
  answer: string;
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DIGITS_RE = /^\d+$/;
const MAX_OFFSET = 10_000;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseNonNegativeInt(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    return null;
  }
  return value;
}

export function validateCreateCategory(
  body: unknown,
): FaqValidationResult<CreateCategoryInput> {
  if (!isPlainObject(body)) {
    return {
      ok: false,
      details: { _body: "Request body must be a JSON object." },
    };
  }

  const details: Record<string, string> = {};
  const allowed = new Set(["name", "sortOrder"]);
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) {
      details[key] = `Field "${key}" is not supported.`;
    }
  }

  let name = "";
  if (typeof body.name !== "string") {
    details.name = "Category name is required.";
  } else {
    const trimmed = body.name.trim();
    if (isUnicodeBlank(trimmed)) {
      details.name = "Category name cannot be empty.";
    } else if (trimmed.length > FAQ_RULES.categoryNameMax) {
      details.name = `Category name must be at most ${FAQ_RULES.categoryNameMax} characters.`;
    } else {
      name = trimmed;
    }
  }

  let sortOrder: number | undefined;
  if ("sortOrder" in body && body.sortOrder !== undefined) {
    const parsed = parseNonNegativeInt(body.sortOrder);
    if (parsed === null) {
      details.sortOrder = "Sort order must be a non-negative integer.";
    } else {
      sortOrder = parsed;
    }
  }

  if (Object.keys(details).length > 0) {
    return { ok: false, details };
  }

  return {
    ok: true,
    value: sortOrder === undefined ? { name } : { name, sortOrder },
  };
}

export function validateUpdateCategory(
  body: unknown,
): FaqValidationResult<UpdateCategoryInput> {
  if (!isPlainObject(body)) {
    return {
      ok: false,
      details: { _body: "Request body must be a JSON object." },
    };
  }

  const details: Record<string, string> = {};
  const allowed = new Set(["name", "sortOrder"]);
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) {
      details[key] = `Field "${key}" is not supported.`;
    }
  }

  const patch: UpdateCategoryInput = {};

  if ("name" in body) {
    if (typeof body.name !== "string") {
      details.name = "Category name must be a string.";
    } else {
      const trimmed = body.name.trim();
      if (isUnicodeBlank(trimmed)) {
        details.name = "Category name cannot be empty.";
      } else if (trimmed.length > FAQ_RULES.categoryNameMax) {
        details.name = `Category name must be at most ${FAQ_RULES.categoryNameMax} characters.`;
      } else {
        patch.name = trimmed;
      }
    }
  }

  if ("sortOrder" in body) {
    const parsed = parseNonNegativeInt(body.sortOrder);
    if (parsed === null) {
      details.sortOrder = "Sort order must be a non-negative integer.";
    } else {
      patch.sortOrder = parsed;
    }
  }

  if (Object.keys(details).length > 0) {
    return { ok: false, details };
  }

  if (Object.keys(patch).length === 0) {
    return {
      ok: false,
      details: { _body: "Provide at least one field to update." },
    };
  }

  return { ok: true, value: patch };
}

export function validateCreateFaq(
  body: unknown,
): FaqValidationResult<CreateFaqInput> {
  if (!isPlainObject(body)) {
    return {
      ok: false,
      details: { _body: "Request body must be a JSON object." },
    };
  }

  const details: Record<string, string> = {};
  const allowed = new Set([
    "categoryId",
    "question",
    "answer",
    "sortOrder",
    "isPublished",
  ]);
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) {
      details[key] = `Field "${key}" is not supported.`;
    }
  }

  if (!isValidUuid(body.categoryId)) {
    details.categoryId = "Category ID must be a valid UUID.";
  }

  let question = "";
  if (typeof body.question !== "string") {
    details.question = "Question is required.";
  } else {
    const trimmed = body.question.trim();
    if (isUnicodeBlank(trimmed)) {
      details.question = "Question cannot be empty.";
    } else if (trimmed.length > FAQ_RULES.questionMax) {
      details.question = `Question must be at most ${FAQ_RULES.questionMax} characters.`;
    } else {
      question = trimmed;
    }
  }

  let answer = "";
  if (typeof body.answer !== "string") {
    details.answer = "Answer is required.";
  } else {
    const cleaned = sanitizeFaqAnswer(body.answer);
    if (isUnicodeBlank(cleaned)) {
      details.answer = "Answer cannot be empty.";
    } else if (cleaned.length > FAQ_RULES.answerMax) {
      details.answer = `Answer must be at most ${FAQ_RULES.answerMax} characters.`;
    } else {
      answer = cleaned;
    }
  }

  let sortOrder: number | undefined;
  if ("sortOrder" in body && body.sortOrder !== undefined) {
    const parsed = parseNonNegativeInt(body.sortOrder);
    if (parsed === null) {
      details.sortOrder = "Sort order must be a non-negative integer.";
    } else {
      sortOrder = parsed;
    }
  }

  let isPublished: boolean | undefined;
  if ("isPublished" in body && body.isPublished !== undefined) {
    if (typeof body.isPublished !== "boolean") {
      details.isPublished = "isPublished must be a boolean.";
    } else {
      isPublished = body.isPublished;
    }
  }

  if (Object.keys(details).length > 0) {
    return { ok: false, details };
  }

  return {
    ok: true,
    value: {
      categoryId: body.categoryId as string,
      question,
      answer,
      ...(sortOrder !== undefined ? { sortOrder } : {}),
      ...(isPublished !== undefined ? { isPublished } : {}),
    },
  };
}

export function validateUpdateFaq(
  body: unknown,
): FaqValidationResult<UpdateFaqInput> {
  if (!isPlainObject(body)) {
    return {
      ok: false,
      details: { _body: "Request body must be a JSON object." },
    };
  }

  const details: Record<string, string> = {};
  const allowed = new Set([
    "categoryId",
    "question",
    "answer",
    "sortOrder",
    "isPublished",
  ]);
  for (const key of Object.keys(body)) {
    if (!allowed.has(key)) {
      details[key] = `Field "${key}" is not supported.`;
    }
  }

  const patch: UpdateFaqInput = {};

  if ("categoryId" in body) {
    if (!isValidUuid(body.categoryId)) {
      details.categoryId = "Category ID must be a valid UUID.";
    } else {
      patch.categoryId = body.categoryId;
    }
  }

  if ("question" in body) {
    if (typeof body.question !== "string") {
      details.question = "Question must be a string.";
    } else {
      const trimmed = body.question.trim();
      if (isUnicodeBlank(trimmed)) {
        details.question = "Question cannot be empty.";
      } else if (trimmed.length > FAQ_RULES.questionMax) {
        details.question = `Question must be at most ${FAQ_RULES.questionMax} characters.`;
      } else {
        patch.question = trimmed;
      }
    }
  }

  if ("answer" in body) {
    if (typeof body.answer !== "string") {
      details.answer = "Answer must be a string.";
    } else {
      const cleaned = sanitizeFaqAnswer(body.answer);
      if (isUnicodeBlank(cleaned)) {
        details.answer = "Answer cannot be empty.";
      } else if (cleaned.length > FAQ_RULES.answerMax) {
        details.answer = `Answer must be at most ${FAQ_RULES.answerMax} characters.`;
      } else {
        patch.answer = cleaned;
      }
    }
  }

  if ("sortOrder" in body) {
    const parsed = parseNonNegativeInt(body.sortOrder);
    if (parsed === null) {
      details.sortOrder = "Sort order must be a non-negative integer.";
    } else {
      patch.sortOrder = parsed;
    }
  }

  if ("isPublished" in body) {
    if (typeof body.isPublished !== "boolean") {
      details.isPublished = "isPublished must be a boolean.";
    } else {
      patch.isPublished = body.isPublished;
    }
  }

  if (Object.keys(details).length > 0) {
    return { ok: false, details };
  }

  if (Object.keys(patch).length === 0) {
    return {
      ok: false,
      details: { _body: "Provide at least one field to update." },
    };
  }

  return { ok: true, value: patch };
}

export function validateReorderInput(
  body: unknown,
): FaqValidationResult<ReorderFaqInput> {
  if (!isPlainObject(body)) {
    return {
      ok: false,
      details: { _body: "Request body must be a JSON object." },
    };
  }

  const details: Record<string, string> = {};
  const target = body.target;
  if (target !== "categories" && target !== "faqs") {
    details.target = 'Target must be "categories" or "faqs".';
  }

  if (target === "faqs" && !isValidUuid(body.categoryId)) {
    details.categoryId =
      "Category ID must be a valid UUID when reordering FAQs.";
  }

  if (!Array.isArray(body.ids) || body.ids.length === 0) {
    details.ids = "ids must be a non-empty array of UUIDs.";
  } else {
    const seen = new Set<string>();
    for (const id of body.ids) {
      if (!isValidUuid(id)) {
        details.ids = "Every entry in ids must be a valid UUID.";
        break;
      }
      if (seen.has(id)) {
        details.ids = "ids must not contain duplicate UUIDs.";
        break;
      }
      seen.add(id);
    }
  }

  if (Object.keys(details).length > 0) {
    return { ok: false, details };
  }

  if (target === "categories") {
    return {
      ok: true,
      value: { target: "categories", ids: body.ids as Array<string> },
    };
  }

  return {
    ok: true,
    value: {
      target: "faqs",
      categoryId: body.categoryId as string,
      ids: body.ids as Array<string>,
    },
  };
}

export function parseAdminFaqListFilters(
  searchParams: URLSearchParams,
): FaqValidationResult<AdminFaqListFilters> {
  const details: Record<string, string> = {};

  let categoryId: string | null = null;
  const rawCategoryId = searchParams.get("categoryId");
  if (rawCategoryId !== null && rawCategoryId !== "") {
    if (!isValidUuid(rawCategoryId)) {
      details.categoryId = "categoryId must be a valid UUID.";
    } else {
      categoryId = rawCategoryId;
    }
  }

  let status: AdminFaqStatusFilter = "all";
  const rawStatus = searchParams.get("status");
  if (rawStatus !== null && rawStatus !== "") {
    if (
      rawStatus !== "all" &&
      rawStatus !== "published" &&
      rawStatus !== "hidden"
    ) {
      details.status = 'status must be "all", "published", or "hidden".';
    } else {
      status = rawStatus;
    }
  }

  let q: string | null = null;
  const rawQ = searchParams.get("q");
  if (rawQ !== null && !isUnicodeBlank(rawQ)) {
    const trimmed = rawQ.trim();
    if (trimmed.length > FAQ_RULES.searchQueryMax) {
      details.q = `Search query must be at most ${FAQ_RULES.searchQueryMax} characters.`;
    } else {
      q = trimmed;
    }
  }

  const rawIncludeDeleted = searchParams.get("includeDeleted");
  const includeDeleted =
    rawIncludeDeleted === "true" || rawIncludeDeleted === "1";

  let limit: number = FAQ_RULES.adminListDefaultLimit;
  const rawLimit = searchParams.get("limit");
  if (rawLimit !== null && rawLimit !== "") {
    if (!DIGITS_RE.test(rawLimit)) {
      details.limit = "Limit must be a positive integer.";
    } else {
      const parsed = Number.parseInt(rawLimit, 10);
      if (parsed < 1 || parsed > FAQ_RULES.adminListMaxLimit) {
        details.limit = `Limit must be between 1 and ${FAQ_RULES.adminListMaxLimit}.`;
      } else {
        limit = parsed;
      }
    }
  }

  let offset = 0;
  const rawOffset = searchParams.get("offset");
  if (rawOffset !== null && rawOffset !== "") {
    if (!DIGITS_RE.test(rawOffset)) {
      details.offset = "Offset must be a non-negative integer.";
    } else {
      const parsed = Number.parseInt(rawOffset, 10);
      if (parsed < 0 || parsed > MAX_OFFSET) {
        details.offset = `Offset must be between 0 and ${MAX_OFFSET}.`;
      } else {
        offset = parsed;
      }
    }
  }

  if (Object.keys(details).length > 0) {
    return { ok: false, details };
  }

  return {
    ok: true,
    value: { categoryId, status, q, includeDeleted, limit, offset },
  };
}

function mapCategoryRow(row: CategoryDbRow): AdminFaqCategory {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function mapFaqRow(row: FaqDbRow): AdminFaqItem {
  return {
    id: row.id,
    categoryId: row.category_id,
    question: row.question,
    answer: row.answer,
    sortOrder: row.sort_order,
    isPublished: row.is_published,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
    deletedAt: row.deleted_at,
    deletedBy: row.deleted_by,
  };
}

const CATEGORY_SELECT = "id,name,sort_order,created_at,updated_at,deleted_at";
const FAQ_SELECT =
  "id,category_id,question,answer,sort_order,is_published,created_at,updated_at,updated_by,deleted_at,deleted_by";

export async function listAdminFaqCategories(
  includeDeleted = false,
  database = authDatabase(),
): Promise<Array<AdminFaqCategory>> {
  let query = database
    .from("faq_categories")
    .select(CATEGORY_SELECT)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });

  if (!includeDeleted) {
    query = query.is("deleted_at", null);
  }

  const { data, error } = await query;
  if (error) throw new Error("Could not list FAQ categories");
  return ((data ?? []) as unknown as Array<CategoryDbRow>).map(mapCategoryRow);
}

export async function createAdminFaqCategory(
  input: CreateCategoryInput,
  database = authDatabase(),
): Promise<AdminFaqCategory> {
  const { data, error } = await database
    .from("faq_categories")
    .insert({
      name: input.name,
      ...(input.sortOrder !== undefined ? { sort_order: input.sortOrder } : {}),
    })
    .select(CATEGORY_SELECT)
    .single();

  if (error || !data) throw new Error("Could not create FAQ category");
  return mapCategoryRow(data as unknown as CategoryDbRow);
}

export async function updateAdminFaqCategory(
  id: string,
  input: UpdateCategoryInput,
  database = authDatabase(),
): Promise<AdminFaqCategory | null> {
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.sortOrder !== undefined) patch.sort_order = input.sortOrder;

  const { data, error } = await database
    .from("faq_categories")
    .update(patch)
    .eq("id", id)
    .is("deleted_at", null)
    .select(CATEGORY_SELECT)
    .maybeSingle();

  if (error) throw new Error("Could not update FAQ category");
  if (!data) return null;
  return mapCategoryRow(data as unknown as CategoryDbRow);
}

export type DeleteCategoryResult =
  | { ok: true; category: AdminFaqCategory }
  | { ok: false; code: "NOT_FOUND" | "CATEGORY_NOT_EMPTY" };

export async function deleteAdminFaqCategory(
  id: string,
  database = authDatabase(),
): Promise<DeleteCategoryResult> {
  const { data: existing, error: fetchError } = await database
    .from("faq_categories")
    .select(CATEGORY_SELECT)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (fetchError) throw new Error("Could not check FAQ category");
  if (!existing) return { ok: false, code: "NOT_FOUND" };

  const { count, error: countError } = await database
    .from("faqs")
    .select("id", { count: "exact", head: true })
    .eq("category_id", id)
    .is("deleted_at", null);

  if (countError) throw new Error("Could not verify category FAQs");
  if ((count ?? 0) > 0) {
    return { ok: false, code: "CATEGORY_NOT_EMPTY" };
  }

  const { data: deleted, error: deleteError } = await database
    .from("faq_categories")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null)
    .select(CATEGORY_SELECT)
    .maybeSingle();

  if (deleteError || !deleted) throw new Error("Could not delete FAQ category");
  return {
    ok: true,
    category: mapCategoryRow(deleted as unknown as CategoryDbRow),
  };
}

export async function listAdminFaqs(
  filters: AdminFaqListFilters,
  database = authDatabase(),
): Promise<AdminFaqListResponse> {
  let query = database.from("faqs").select(FAQ_SELECT, { count: "exact" });

  if (!filters.includeDeleted) {
    query = query.is("deleted_at", null);
  }
  if (filters.categoryId) {
    query = query.eq("category_id", filters.categoryId);
  }
  if (filters.status === "published") {
    query = query.eq("is_published", true);
  } else if (filters.status === "hidden") {
    query = query.eq("is_published", false);
  }
  if (filters.q) {
    const escaped = filters.q.replace(/[%_,]/g, "");
    if (escaped.length > 0) {
      query = query.or(`question.ilike.%${escaped}%,answer.ilike.%${escaped}%`);
    }
  }

  const rangeEnd = filters.offset + filters.limit - 1;
  const { data, count, error } = await query
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true })
    .range(filters.offset, rangeEnd);

  if (error) throw new Error("Could not list FAQs");

  const items = ((data ?? []) as unknown as Array<FaqDbRow>).map(mapFaqRow);
  const total = typeof count === "number" ? count : items.length;
  const hasMore = filters.offset + items.length < total;
  const nextOffset = hasMore ? filters.offset + items.length : null;

  return {
    items,
    pagination: {
      limit: filters.limit,
      offset: filters.offset,
      total,
      hasMore,
      nextOffset,
    },
  };
}

export async function createAdminFaq(
  input: CreateFaqInput,
  adminId: string,
  database = authDatabase(),
): Promise<AdminFaqItem> {
  const { data, error } = await database
    .from("faqs")
    .insert({
      category_id: input.categoryId,
      question: input.question,
      answer: sanitizeFaqAnswer(input.answer),
      sort_order: input.sortOrder ?? 0,
      is_published: input.isPublished ?? false,
      updated_by: adminId,
    })
    .select(FAQ_SELECT)
    .single();

  if (error || !data) throw new Error("Could not create FAQ");
  return mapFaqRow(data as unknown as FaqDbRow);
}

export async function updateAdminFaq(
  id: string,
  input: UpdateFaqInput,
  adminId: string,
  database = authDatabase(),
): Promise<AdminFaqItem | null> {
  const patch: Record<string, unknown> = { updated_by: adminId };
  if (input.categoryId !== undefined) patch.category_id = input.categoryId;
  if (input.question !== undefined) patch.question = input.question;
  if (input.answer !== undefined)
    patch.answer = sanitizeFaqAnswer(input.answer);
  if (input.sortOrder !== undefined) patch.sort_order = input.sortOrder;
  if (input.isPublished !== undefined) patch.is_published = input.isPublished;

  const { data, error } = await database
    .from("faqs")
    .update(patch)
    .eq("id", id)
    .is("deleted_at", null)
    .select(FAQ_SELECT)
    .maybeSingle();

  if (error) throw new Error("Could not update FAQ");
  if (!data) return null;
  return mapFaqRow(data as unknown as FaqDbRow);
}

export async function softDeleteAdminFaq(
  id: string,
  adminId: string,
  database = authDatabase(),
): Promise<AdminFaqItem | null> {
  const now = new Date().toISOString();
  const { data, error } = await database
    .from("faqs")
    .update({
      deleted_at: now,
      deleted_by: adminId,
      updated_by: adminId,
    })
    .eq("id", id)
    .is("deleted_at", null)
    .select(FAQ_SELECT)
    .maybeSingle();

  if (error) throw new Error("Could not delete FAQ");
  if (!data) return null;
  return mapFaqRow(data as unknown as FaqDbRow);
}

export async function restoreAdminFaq(
  id: string,
  adminId: string,
  database = authDatabase(),
): Promise<AdminFaqItem | null> {
  const { data, error } = await database
    .from("faqs")
    .update({
      deleted_at: null,
      deleted_by: null,
      updated_by: adminId,
    })
    .eq("id", id)
    .not("deleted_at", "is", null)
    .select(FAQ_SELECT)
    .maybeSingle();

  if (error) throw new Error("Could not restore FAQ");
  if (!data) return null;
  return mapFaqRow(data as unknown as FaqDbRow);
}

export type ReorderResult =
  { ok: true; updatedCount: number } | { ok: false; code: "NOT_FOUND" };

export async function reorderAdminFaqItems(
  input: ReorderFaqInput,
  adminId: string,
  database = authDatabase(),
): Promise<ReorderResult> {
  if (input.target === "categories") {
    const { data: rows, error: checkError } = await database
      .from("faq_categories")
      .select("id")
      .in("id", input.ids)
      .is("deleted_at", null);

    if (checkError) throw new Error("Could not verify categories for reorder");
    if ((rows ?? []).length !== input.ids.length) {
      return { ok: false, code: "NOT_FOUND" };
    }

    for (let index = 0; index < input.ids.length; index += 1) {
      const { error } = await database
        .from("faq_categories")
        .update({ sort_order: index })
        .eq("id", input.ids[index])
        .is("deleted_at", null);
      if (error) throw new Error("Could not reorder categories");
    }

    return { ok: true, updatedCount: input.ids.length };
  }

  const { data: rows, error: checkError } = await database
    .from("faqs")
    .select("id")
    .eq("category_id", input.categoryId)
    .in("id", input.ids)
    .is("deleted_at", null);

  if (checkError) throw new Error("Could not verify FAQs for reorder");
  if ((rows ?? []).length !== input.ids.length) {
    return { ok: false, code: "NOT_FOUND" };
  }

  for (let index = 0; index < input.ids.length; index += 1) {
    const { error } = await database
      .from("faqs")
      .update({ sort_order: index, updated_by: adminId })
      .eq("id", input.ids[index])
      .eq("category_id", input.categoryId)
      .is("deleted_at", null);
    if (error) throw new Error("Could not reorder FAQs");
  }

  return { ok: true, updatedCount: input.ids.length };
}
