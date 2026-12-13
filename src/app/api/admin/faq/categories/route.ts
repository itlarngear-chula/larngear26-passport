import { type NextRequest, NextResponse } from "next/server";
import {
  AUTH_NO_STORE,
  authError,
  requireAdmin,
  requireSameOrigin,
} from "@/lib/auth/guards";
import {
  createAdminFaqCategory,
  listAdminFaqCategories,
  validateCreateCategory,
} from "@/lib/faq/admin";
import { faqValidationErrorResponse } from "@/lib/faq/faq";

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const includeDeleted =
    request.nextUrl.searchParams.get("includeDeleted") === "true";

  try {
    const categories = await listAdminFaqCategories(includeDeleted);
    return NextResponse.json(
      { categories },
      { status: 200, headers: AUTH_NO_STORE },
    );
  } catch (error) {
    console.error("Failed to list FAQ categories", error);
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

  const validated = validateCreateCategory(body);
  if (!validated.ok) return faqValidationErrorResponse(validated.details);

  try {
    const category = await createAdminFaqCategory(validated.value);
    return NextResponse.json(
      { category },
      { status: 201, headers: AUTH_NO_STORE },
    );
  } catch (error) {
    console.error("Failed to create FAQ category", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
