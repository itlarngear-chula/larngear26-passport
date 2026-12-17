import { type NextRequest, NextResponse } from "next/server";
import { FAQ_RULES } from "@/config/faq-rules";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import type { ApiErrorCode } from "@/lib/auth/types";
import {
  faqErrorResponse,
  isUnicodeBlank,
  sanitizeFaqAnswer,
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
  nextCursor: string | null;
}

interface CategoryRow {
  id: string;
  name: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface FaqRow {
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

type Details = Record<string, string>;
type Database = ReturnType<typeof authDatabase>;
type Context = { database: Database; adminId: string };

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
// PostgreSQL text cannot store NUL or unpaired surrogates.
const UNSTORABLE = /\0|\p{Surrogate}/u;
const INT4_MAX = 2_147_483_647;
const MAX_BODY_BYTES = 64 * 1024;
const CATEGORY_FIELDS = "id,name,sort_order,created_at,updated_at,deleted_at";
const FAQ_FIELDS =
  "id,category_id,question,answer,sort_order,is_published,created_at,updated_at,updated_by,deleted_at,deleted_by";
const CATEGORY_UNAVAILABLE = "Category does not exist or has been deleted.";

class RequestError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: Details;

  constructor(code: ApiErrorCode, status: number, details?: Details) {
    super(code);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

function invalid(details: Details): never {
  throw new RequestError("VALIDATION_ERROR", 400, details);
}

function notFound(): never {
  throw new RequestError("NOT_FOUND", 404);
}

/** Runs an Admin FAQ handler behind the permission and same-origin checks. */
export async function withAdminFaq(
  request: NextRequest,
  run: (context: Context) => Promise<NextResponse>,
) {
  const auth = await requireAdminPermission(request, "faq.manage");
  if (!auth.ok) return auth.response;
  if (request.method !== "GET") {
    const origin = requireSameOrigin(request);
    if (!origin.ok) return origin.response;
  }
  try {
    return await run({ database: authDatabase(), adminId: auth.user.id });
  } catch (error) {
    if (error instanceof RequestError)
      return faqErrorResponse(error.code, error.status, error.details);
    console.error("Admin FAQ operation failed", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}

function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: AUTH_NO_STORE });
}

function noContent() {
  return new NextResponse(null, { status: 204, headers: AUTH_NO_STORE });
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

async function readObject(
  request: NextRequest,
  allowed: ReadonlyArray<string>,
  { optional = false } = {},
) {
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES)
    throw new RequestError("PAYLOAD_TOO_LARGE", 413);
  if (optional && text === "") return { body: {}, details: {} };

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    invalid({ _body: "Invalid JSON body." });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body))
    invalid({ _body: "Request body must be a JSON object." });

  const details: Details = {};
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key))
      details[key] = `Field "${key}" is not supported.`;
  }
  return { body: body as Record<string, unknown>, details };
}

/** Returns the cleaned text, or records why it is invalid in `details`. */
function readText(
  value: unknown,
  field: string,
  label: string,
  max: number,
  details: Details,
  clean: (value: string) => string = (text) => text.trim(),
) {
  if (typeof value !== "string") {
    details[field] = `${label} is required.`;
    return "";
  }
  const text = clean(value);
  if (isUnicodeBlank(text)) details[field] = `${label} cannot be empty.`;
  else if (text.length > max)
    details[field] = `${label} must be at most ${max} characters.`;
  else if (UNSTORABLE.test(text))
    details[field] = `${label} contains an unsupported character.`;
  return text;
}

function readUuid(value: unknown, field: string, details: Details) {
  if (typeof value === "string" && UUID.test(value)) return value.toLowerCase();
  details[field] = `${field} must be a valid UUID.`;
  return "";
}

function requireId(id: string) {
  const details: Details = {};
  const value = readUuid(id, "id", details);
  finish(details);
  return value;
}

function finish(details: Details) {
  if (Object.keys(details).length > 0) invalid(details);
}

async function readCategoryName(request: NextRequest) {
  const { body, details } = await readObject(request, ["name"]);
  const name = readText(
    body.name,
    "name",
    "Category name",
    FAQ_RULES.categoryNameMax,
    details,
  );
  finish(details);
  return name;
}

type FaqPatch = Partial<
  Pick<FaqRow, "category_id" | "question" | "answer" | "is_published">
>;

/** On create every text field is required; on edit only the fields sent. */
async function readFaq(request: NextRequest, mode: "create" | "edit") {
  const { body, details } = await readObject(request, [
    "categoryId",
    "question",
    "answer",
    "isPublished",
  ]);
  const wants = (key: string) => mode === "create" || key in body;
  const patch: FaqPatch = {};

  if (wants("categoryId"))
    patch.category_id = readUuid(body.categoryId, "categoryId", details);
  if (wants("question"))
    patch.question = readText(
      body.question,
      "question",
      "Question",
      FAQ_RULES.questionMax,
      details,
    );
  if (wants("answer"))
    patch.answer = readText(
      body.answer,
      "answer",
      "Answer",
      FAQ_RULES.answerMax,
      details,
      sanitizeFaqAnswer,
    );
  if ("isPublished" in body) {
    if (typeof body.isPublished === "boolean")
      patch.is_published = body.isPublished;
    else details.isPublished = "isPublished must be a boolean.";
  }

  finish(details);
  if (Object.keys(patch).length === 0)
    invalid({ _body: "Provide at least one field to update." });
  return patch;
}

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

type DatabaseError = { code?: string; message: string } | null;

function fail(action: string, error: DatabaseError): never {
  throw new Error(`Could not ${action}`, { cause: error });
}

function rejectDuplicateName(error: DatabaseError) {
  if (
    error?.code === "23505" &&
    error.message.includes("uq_faq_categories_active_name")
  )
    invalid({ name: "A category with this name already exists." });
}

function rejectMissingCategory(error: DatabaseError) {
  if (
    error?.code === "23503" &&
    /faqs_active_category|faqs_category_id_fkey/.test(error.message)
  )
    invalid({ categoryId: CATEGORY_UNAVAILABLE });
}

function toCategory(row: CategoryRow): AdminFaqCategory {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function toFaq(row: FaqRow): AdminFaqItem {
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

/** Position after the last active category, or the last active FAQ in one. */
async function nextPosition(database: Database, categoryId?: string) {
  let query = database
    .from(categoryId ? "faqs" : "faq_categories")
    .select("sort_order")
    .is("deleted_at", null);
  if (categoryId) query = query.eq("category_id", categoryId);
  const { data, error } = await query
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) fail("read the last position", error);
  return data ? (data.sort_order as number) + 1 : 0;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function listCategories(
  request: NextRequest,
  { database }: Context,
) {
  const details: Details = {};
  const includeDeleted = readFlag(request.nextUrl.searchParams, details);
  finish(details);

  let query = database.from("faq_categories").select(CATEGORY_FIELDS);
  if (!includeDeleted) query = query.is("deleted_at", null);
  const { data, error } = await query.order("sort_order").order("id");
  if (error) fail("list FAQ categories", error);
  return json({ categories: (data as Array<CategoryRow>).map(toCategory) });
}

export async function createCategory(
  request: NextRequest,
  { database }: Context,
) {
  const name = await readCategoryName(request);
  const { data, error } = await database
    .from("faq_categories")
    .insert({ name, sort_order: await nextPosition(database) })
    .select(CATEGORY_FIELDS)
    .single();
  rejectDuplicateName(error);
  if (error) fail("create the FAQ category", error);
  return json({ category: toCategory(data as CategoryRow) }, 201);
}

export async function editCategory(
  request: NextRequest,
  rawId: string,
  { database }: Context,
) {
  const id = requireId(rawId);
  const name = await readCategoryName(request);
  const { data, error } = await database
    .from("faq_categories")
    .update({ name })
    .eq("id", id)
    .is("deleted_at", null)
    .select(CATEGORY_FIELDS)
    .maybeSingle();
  rejectDuplicateName(error);
  if (error) fail("edit the FAQ category", error);
  if (!data) notFound();
  return json({ category: toCategory(data as CategoryRow) });
}

export async function deleteCategory(rawId: string, { database }: Context) {
  const { data, error } = await database
    .from("faq_categories")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", requireId(rawId))
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  // trg_faq_categories_block_nonempty_soft_delete is the only source of 23503.
  if (error?.code === "23503")
    throw new RequestError("CATEGORY_NOT_EMPTY", 409);
  if (error) fail("delete the FAQ category", error);
  if (!data) notFound();
  return noContent();
}

// ---------------------------------------------------------------------------
// FAQs
// ---------------------------------------------------------------------------

function readFlag(params: URLSearchParams, details: Details) {
  const value = params.get("includeDeleted");
  if (value !== null && value !== "true" && value !== "false")
    details.includeDeleted = 'includeDeleted must be "true" or "false".';
  return value === "true";
}

type Cursor = [
  categoryOrder: number,
  categoryId: string,
  order: number,
  id: string,
];

function encodeCursor(cursor: Cursor) {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

function decodeCursor(raw: string): Cursor | null {
  const isOrder = (value: unknown) =>
    Number.isInteger(value) &&
    (value as number) >= 0 &&
    (value as number) <= INT4_MAX;
  const isId = (value: unknown) =>
    typeof value === "string" && UUID.test(value);
  try {
    const value: unknown = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8"),
    );
    if (
      Array.isArray(value) &&
      value.length === 4 &&
      isOrder(value[0]) &&
      isId(value[1]) &&
      isOrder(value[2]) &&
      isId(value[3])
    )
      return value as Cursor;
  } catch {
    // Not a cursor this API issued.
  }
  return null;
}

export async function listFaqs(request: NextRequest, { database }: Context) {
  const params = request.nextUrl.searchParams;
  const details: Details = {};

  const rawCategory = params.get("category");
  const category =
    rawCategory === null ? null : readUuid(rawCategory, "category", details);

  const status = params.get("status");
  if (status !== null && status !== "published" && status !== "hidden")
    details.status = 'status must be "published" or "hidden".';

  const keyword = params.get("keyword")?.trim() ?? "";
  if (keyword.length > FAQ_RULES.searchQueryMax)
    details.keyword = `keyword must be at most ${FAQ_RULES.searchQueryMax} characters.`;
  else if (UNSTORABLE.test(keyword))
    details.keyword = "keyword contains an unsupported character.";

  const includeDeleted = readFlag(params, details);

  const rawLimit = params.get("limit") ?? `${FAQ_RULES.adminListDefaultLimit}`;
  const limit = /^\d{1,4}$/.test(rawLimit) ? Number(rawLimit) : 0;
  if (limit < 1 || limit > FAQ_RULES.adminListMaxLimit)
    details.limit = `limit must be between 1 and ${FAQ_RULES.adminListMaxLimit}.`;

  const rawCursor = params.get("cursor");
  const after = rawCursor === null ? null : decodeCursor(rawCursor);
  if (rawCursor !== null && after === null)
    details.cursor = "cursor is invalid.";

  finish(details);

  const { data, error } = await database.rpc("list_admin_faqs", {
    p_limit: limit + 1,
    p_category_id: category,
    p_is_published: status === null ? null : status === "published",
    p_keyword: isUnicodeBlank(keyword) ? null : keyword,
    p_include_deleted: includeDeleted,
    p_after_category_order: after?.[0] ?? null,
    p_after_category_id: after?.[1] ?? null,
    p_after_order: after?.[2] ?? null,
    p_after_id: after?.[3] ?? null,
  });
  if (error) fail("list FAQs", error);

  const found = data as Array<FaqRow & { category_sort_order: number }>;
  const rows = found.slice(0, limit);
  const last = rows.at(-1);
  return json({
    items: rows.map(toFaq),
    nextCursor:
      found.length > limit && last
        ? encodeCursor([
            last.category_sort_order,
            last.category_id,
            last.sort_order,
            last.id,
          ])
        : null,
  } satisfies AdminFaqListResponse);
}

export async function createFaq(
  request: NextRequest,
  { database, adminId }: Context,
) {
  const faq = await readFaq(request, "create");
  const { data, error } = await database
    .from("faqs")
    .insert({
      ...faq,
      sort_order: await nextPosition(database, faq.category_id),
      updated_by: adminId,
    })
    .select(FAQ_FIELDS)
    .single();
  rejectMissingCategory(error);
  if (error) fail("create the FAQ", error);
  return json({ faq: toFaq(data as FaqRow) }, 201);
}

export async function editFaq(
  request: NextRequest,
  rawId: string,
  { database, adminId }: Context,
) {
  const id = requireId(rawId);
  const patch: FaqPatch & { sort_order?: number } = await readFaq(
    request,
    "edit",
  );

  if (patch.category_id) {
    const { data: current, error } = await database
      .from("faqs")
      .select("category_id")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();
    if (error) fail("read the FAQ", error);
    if (!current) notFound();
    // Moving appends to the new category; its old position means nothing there.
    if (current.category_id !== patch.category_id)
      patch.sort_order = await nextPosition(database, patch.category_id);
  }

  const { data, error } = await database
    .from("faqs")
    .update({ ...patch, updated_by: adminId })
    .eq("id", id)
    .is("deleted_at", null)
    .select(FAQ_FIELDS)
    .maybeSingle();
  rejectMissingCategory(error);
  if (error) fail("edit the FAQ", error);
  if (!data) notFound();
  return json({ faq: toFaq(data as FaqRow) });
}

export async function deleteFaq(rawId: string, { database, adminId }: Context) {
  const { data, error } = await database
    .from("faqs")
    .update({
      deleted_at: new Date().toISOString(),
      deleted_by: adminId,
      updated_by: adminId,
    })
    .eq("id", requireId(rawId))
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  if (error) fail("delete the FAQ", error);
  if (!data) notFound();
  return noContent();
}

/**
 * Restores to the end of its category. If that category has been deleted since,
 * the body must name another one.
 */
export async function restoreFaq(
  request: NextRequest,
  rawId: string,
  { database, adminId }: Context,
) {
  const id = requireId(rawId);
  const { body, details } = await readObject(request, ["categoryId"], {
    optional: true,
  });
  const target =
    "categoryId" in body
      ? readUuid(body.categoryId, "categoryId", details)
      : null;
  finish(details);

  const { data: current, error: readError } = await database
    .from("faqs")
    .select("category_id")
    .eq("id", id)
    .not("deleted_at", "is", null)
    .maybeSingle();
  if (readError) fail("read the FAQ", readError);
  if (!current) notFound();

  const categoryId = target ?? (current.category_id as string);
  const { data, error } = await database
    .from("faqs")
    .update({
      category_id: categoryId,
      sort_order: await nextPosition(database, categoryId),
      deleted_at: null,
      deleted_by: null,
      updated_by: adminId,
    })
    .eq("id", id)
    .not("deleted_at", "is", null)
    .select(FAQ_FIELDS)
    .maybeSingle();
  rejectMissingCategory(error);
  if (error) fail("restore the FAQ", error);
  if (!data) notFound();
  return json({ faq: toFaq(data as FaqRow) });
}

// ---------------------------------------------------------------------------
// Order
// ---------------------------------------------------------------------------

export async function reorder(
  request: NextRequest,
  { database, adminId }: Context,
) {
  const { body, details } = await readObject(request, [
    "target",
    "categoryId",
    "ids",
  ]);
  const { target, ids } = body;
  if (target !== "categories" && target !== "faqs")
    details.target = 'target must be "categories" or "faqs".';
  const categoryId =
    target === "faqs" ? readUuid(body.categoryId, "categoryId", details) : null;
  if (target === "categories" && "categoryId" in body)
    details.categoryId = "categoryId only applies when reordering FAQs.";
  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    !ids.every((id) => typeof id === "string" && UUID.test(id))
  )
    details.ids = "ids must be a non-empty array of UUIDs.";
  finish(details);

  const { data, error } =
    target === "categories"
      ? await database.rpc("reorder_faq_categories", { p_ids: ids })
      : await database.rpc("reorder_faqs", {
          p_category_id: categoryId,
          p_ids: ids,
          p_admin_id: adminId,
        });
  if (error) fail("reorder FAQs", error);
  if (data !== true)
    invalid({
      ids:
        target === "categories"
          ? "ids must list every non-deleted category exactly once."
          : "ids must list every non-deleted FAQ in the category exactly once.",
    });
  return noContent();
}
