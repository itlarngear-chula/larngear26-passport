import { type NextRequest, NextResponse } from "next/server";
import {
  AUTH_NO_STORE,
  authError,
  requireAdmin,
  requireSameOrigin,
} from "@/lib/auth/guards";
import {
  createAdminFaq,
  listAdminFaqs,
  parseAdminFaqListFilters,
  validateCreateFaq,
} from "@/lib/faq/admin";
import { faqValidationErrorResponse } from "@/lib/faq/faq";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const parsed = parseAdminFaqListFilters(request.nextUrl.searchParams);
  if (!parsed.ok) return faqValidationErrorResponse(parsed.details);

  try {
    const result = await listAdminFaqs(parsed.value);
    return NextResponse.json(result, { status: 200, headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to list admin FAQs", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}

export async function POST(request: NextRequest) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return faqValidationErrorResponse({ _body: "Invalid JSON body." });
  }

  const validated = validateCreateFaq(body);
  if (!validated.ok) return faqValidationErrorResponse(validated.details);

  try {
    const faq = await createAdminFaq(validated.value, auth.user.id);
    return NextResponse.json({ faq }, { status: 201, headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to create FAQ", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
