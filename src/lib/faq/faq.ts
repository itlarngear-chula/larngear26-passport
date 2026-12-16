import { NextResponse } from "next/server";
import { FAQ_RULES } from "@/config/faq-rules";
import { AUTH_NO_STORE } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import type { ApiErrorBody, ApiErrorCode } from "@/lib/auth/types";

export interface CamperFaqItem {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  updatedAt: string;
}

export interface CamperFaqCategory {
  id: string;
  name: string;
  sortOrder: number;
  faqs: Array<CamperFaqItem>;
}

export interface CamperFaqResponse {
  categories: Array<CamperFaqCategory>;
  updatedAt: string | null;
}

export interface FaqPublicRow {
  id: string;
  category_id: string;
  category_name: string;
  category_sort_order: number;
  question: string;
  answer: string;
  sort_order: number;
  updated_at: string;
}

export type FaqValidationResult<T> =
  { ok: true; value: T } | { ok: false; details: Record<string, string> };

const UNICODE_BLANK_RE = /^[\s\u200B\uFEFF]*$/u;
const SCRIPT_BLOCK_RE = /<script\b[^>]*>[\s\S]*?<\/script>/gi;
const STYLE_BLOCK_RE = /<style\b[^>]*>[\s\S]*?<\/style>/gi;
/**
 * Matches only real HTML tag names (with word boundary) so normal text like
 * "ส่วนสูง < 150 ซม. หรือ > 190 ซม." or "<camp@example.com>" is preserved.
 */
const HTML_TAG_RE =
  /<\/?(?:a|abbr|audio|b|blockquote|body|br|button|canvas|code|div|em|embed|form|h[1-6]|head|hr|html|i|iframe|img|input|label|li|link|main|meta|nav|noscript|object|ol|option|p|pre|script|section|select|small|source|span|strong|style|svg|table|tbody|td|textarea|tfoot|th|thead|title|tr|u|ul|video)\b[^>]*>/gi;
const UNSAFE_SCHEME_RE =
  /\b(?:javascript|vbscript)\s*:|\bdata\s*:\s*text\/html/gi;

export function isUnicodeBlank(value: string): boolean {
  return UNICODE_BLANK_RE.test(value);
}

/**
 * Sanitizes FAQ answer text to prevent XSS and unsafe HTML injection while
 * preserving Thai text and line breaks.
 */
export function sanitizeFaqAnswer(input: string): string {
  const normalized = input.replace(/\r\n?/g, "\n");
  const stripped = normalized
    .replace(SCRIPT_BLOCK_RE, "")
    .replace(STYLE_BLOCK_RE, "")
    .replace(HTML_TAG_RE, "")
    .replace(UNSAFE_SCHEME_RE, "");

  return stripped.trim();
}

export function faqErrorResponse(
  code: ApiErrorCode,
  status: number,
  details?: Record<string, string>,
) {
  return NextResponse.json(
    {
      error: details ? { code, details } : { code },
    } satisfies ApiErrorBody,
    { status, headers: AUTH_NO_STORE },
  );
}

export function faqValidationErrorResponse(details: Record<string, string>) {
  return faqErrorResponse("VALIDATION_ERROR", 400, details);
}

export function validateFaqSearchQuery(
  rawQuery: string | null,
): FaqValidationResult<string | null> {
  if (rawQuery === null) return { ok: true, value: null };
  const trimmed = rawQuery.trim();
  if (isUnicodeBlank(trimmed)) return { ok: true, value: null };
  if (trimmed.length > FAQ_RULES.searchQueryMax) {
    return {
      ok: false,
      details: {
        q: `Search query must be at most ${FAQ_RULES.searchQueryMax} characters.`,
      },
    };
  }
  return { ok: true, value: trimmed };
}

/**
 * Groups flat `faqs_public` rows into ordered categories, applies optional
 * case-insensitive keyword filtering (supporting Thai and Latin text),
 * sanitizes answers, omits empty categories, and computes `updatedAt`.
 */
export function groupPublishedFaqs(
  rows: ReadonlyArray<FaqPublicRow>,
  query: string | null = null,
): CamperFaqResponse {
  const needle = query ? query.toLocaleLowerCase() : null;
  const categoryMap = new Map<string, CamperFaqCategory>();
  let latestUpdatedAt: string | null = null;
  let latestTimestamp = -1;

  for (const row of rows) {
    const safeAnswer = sanitizeFaqAnswer(row.answer);
    if (needle) {
      const hayQuestion = row.question.toLocaleLowerCase();
      const hayAnswer = safeAnswer.toLocaleLowerCase();
      const hayCategory = row.category_name.toLocaleLowerCase();
      if (
        !hayQuestion.includes(needle) &&
        !hayAnswer.includes(needle) &&
        !hayCategory.includes(needle)
      ) {
        continue;
      }
    }

    let category = categoryMap.get(row.category_id);
    if (!category) {
      category = {
        id: row.category_id,
        name: row.category_name,
        sortOrder: row.category_sort_order,
        faqs: [],
      };
      categoryMap.set(row.category_id, category);
    }

    category.faqs.push({
      id: row.id,
      question: row.question,
      answer: safeAnswer,
      sortOrder: row.sort_order,
      updatedAt: row.updated_at,
    });

    const parsedTs = Date.parse(row.updated_at);
    if (!Number.isNaN(parsedTs) && parsedTs > latestTimestamp) {
      latestTimestamp = parsedTs;
      latestUpdatedAt = row.updated_at;
    }
  }

  const categories = Array.from(categoryMap.values())
    .filter((category) => category.faqs.length > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));

  for (const category of categories) {
    category.faqs.sort(
      (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id),
    );
  }

  return { categories, updatedAt: latestUpdatedAt };
}

interface FaqJoinedDbRow {
  id: string;
  category_id: string;
  question: string;
  answer: string;
  sort_order: number;
  updated_at: string;
  category:
    | { id: string; name: string; sort_order: number }
    | Array<{ id: string; name: string; sort_order: number }>
    | null;
}

const FAQS_JOINED_SELECT =
  "id,category_id,question,answer,sort_order,updated_at,category:faq_categories!inner(id,name,sort_order)";

export async function fetchPublishedFaqs(
  query: string | null = null,
  database = authDatabase(),
): Promise<CamperFaqResponse> {
  const { data, error } = await database
    .from("faqs")
    .select(FAQS_JOINED_SELECT)
    .eq("is_published", true)
    .is("deleted_at", null)
    .is("faq_categories.deleted_at", null)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });

  if (error) {
    throw new Error("Could not load published FAQs");
  }

  const joined = (data ?? []) as unknown as Array<FaqJoinedDbRow>;
  const rows: Array<FaqPublicRow> = [];
  for (const item of joined) {
    const cat = Array.isArray(item.category) ? item.category[0] : item.category;
    if (!cat) continue;
    rows.push({
      id: item.id,
      category_id: item.category_id,
      category_name: cat.name,
      category_sort_order: cat.sort_order,
      question: item.question,
      answer: item.answer,
      sort_order: item.sort_order,
      updated_at: item.updated_at,
    });
  }

  return groupPublishedFaqs(rows, query);
}
