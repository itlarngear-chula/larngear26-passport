import type { NextRequest } from "next/server";
import { createCategory, listCategories, withAdminFaq } from "@/lib/faq/admin";

export function GET(request: NextRequest) {
  return withAdminFaq(request, (context) => listCategories(request, context));
}

export function POST(request: NextRequest) {
  return withAdminFaq(request, (context) => createCategory(request, context));
}
