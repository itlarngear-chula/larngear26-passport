import type { FaqCategoryGroup } from "@/types/faq";

/** What the URL hash points to. `null` means "all categories" / "none open". */
export type FaqLocation = { categoryId: string | null; faqId: string | null };

const HASH_PATTERN = /^#(?:category-([^/]+))?(?:\/?faq-([^/]+))?$/;

/**
 * Reads `#category-<id>`, `#category-<id>/faq-<id>` or `#faq-<id>`.
 * Anything else means no selection.
 */
export function parseFaqHash(hash: string): FaqLocation {
  const match = HASH_PATTERN.exec(hash);
  return { categoryId: match?.[1] ?? null, faqId: match?.[2] ?? null };
}

/** Inverse of `parseFaqHash`; returns "" when nothing is selected. */
export function buildFaqHash({ categoryId, faqId }: FaqLocation): string {
  const parts = [
    categoryId && `category-${categoryId}`,
    faqId && `faq-${faqId}`,
  ].filter(Boolean);
  return parts.length > 0 ? `#${parts.join("/")}` : "";
}

/**
 * Drops ids that no longer exist, so an old link still opens the page. If an
 * Admin has moved the FAQ, the link follows it to its current category.
 */
export function resolveFaqLocation(
  categories: ReadonlyArray<FaqCategoryGroup>,
  { categoryId, faqId }: FaqLocation,
): FaqLocation {
  const owner = faqId
    ? categories.find((c) => c.faqs.some((f) => f.id === faqId))
    : undefined;
  if (owner) {
    return { categoryId: categoryId && owner.id, faqId };
  }
  const exists = categories.some((c) => c.id === categoryId);
  return { categoryId: exists ? categoryId : null, faqId: null };
}

/**
 * Local search with the same rules as `GET /api/faq?q=` (docs/api/faq.md):
 * case-insensitive match on question, answer or category name. Keeps the
 * order and every category, so tabs stay in place with a count of 0.
 */
export function searchFaqs(
  categories: ReadonlyArray<FaqCategoryGroup>,
  query: string,
): ReadonlyArray<FaqCategoryGroup> {
  const needle = query.trim().toLocaleLowerCase();
  if (!needle) return categories;

  const matches = (text: string) => text.toLocaleLowerCase().includes(needle);
  return categories.map((category) =>
    matches(category.name)
      ? category
      : {
          ...category,
          faqs: category.faqs.filter(
            (faq) => matches(faq.question) || matches(faq.answer),
          ),
        },
  );
}
