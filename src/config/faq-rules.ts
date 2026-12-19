/**
 * Single source of truth for FAQ field limits, formatting rules, and caching.
 * Imported by both Camper/Admin API routes and Frontend forms.
 */
export const FAQ_RULES = {
  categoryNameMax: 100,
  questionMax: 300,
  answerMax: 5000,
  searchQueryMax: 100,
  /**
   * Answers are stored and returned as sanitized plain text preserving
   * line breaks (no raw HTML, scripts, or inline event handlers).
   */
  allowedFormatting: "plain-text-with-linebreaks",
  /** Published FAQ response cache window in seconds (public browser cache). */
  publishedFaqCacheMaxAgeSeconds: 60,
  publishedFaqCacheStaleWhileRevalidateSeconds: 30,
  /** Admin list pagination bounds. */
  adminListDefaultLimit: 20,
  adminListMaxLimit: 100,
} as const;
