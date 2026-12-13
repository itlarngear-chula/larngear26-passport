import { type NextRequest, NextResponse } from "next/server";
import { FAQ_RULES } from "@/config/faq-rules";
import { authError, requireAuth } from "@/lib/auth/guards";
import {
  faqValidationErrorResponse,
  fetchPublishedFaqs,
  validateFaqSearchQuery,
} from "@/lib/faq/faq";

const CAMPER_FAQ_CACHE_HEADERS = {
  "Cache-Control": `private, max-age=${FAQ_RULES.camperCacheMaxAgeSeconds}, stale-while-revalidate=${FAQ_RULES.camperCacheStaleWhileRevalidateSeconds}`,
  Vary: "Cookie",
} as const;

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response;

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
      headers: CAMPER_FAQ_CACHE_HEADERS,
    });
  } catch (error) {
    console.error("Failed to fetch published FAQs", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
