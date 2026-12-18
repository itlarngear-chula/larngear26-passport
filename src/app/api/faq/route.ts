import { type NextRequest, NextResponse } from "next/server";
import { FAQ_RULES } from "@/config/faq-rules";
import {
  faqErrorResponse,
  faqValidationErrorResponse,
  fetchPublishedFaqs,
  validateFaqSearchQuery,
} from "@/lib/faq/faq";

const PUBLISHED_FAQ_CACHE_HEADERS = {
  "Cache-Control": `public, max-age=${FAQ_RULES.publishedFaqCacheMaxAgeSeconds}, stale-while-revalidate=${FAQ_RULES.publishedFaqCacheStaleWhileRevalidateSeconds}`,
} as const;

export async function GET(request: NextRequest) {
  const validatedQuery = validateFaqSearchQuery(
    request.nextUrl.searchParams.get("q"),
  );
  if (!validatedQuery.ok) {
    return faqValidationErrorResponse(validatedQuery.details);
  }

  try {
    const payload = await fetchPublishedFaqs(validatedQuery.value);
    return NextResponse.json(payload, {
      status: 200,
      headers: PUBLISHED_FAQ_CACHE_HEADERS,
    });
  } catch (error) {
    console.error("Failed to fetch published FAQs", error);
    return faqErrorResponse("INTERNAL_ERROR", 500);
  }
}
