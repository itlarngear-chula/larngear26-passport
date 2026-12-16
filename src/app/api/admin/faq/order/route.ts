import type { NextRequest } from "next/server";
import { reorder, withAdminFaq } from "@/lib/faq/admin";

export function PUT(request: NextRequest) {
  return withAdminFaq(request, (context) => reorder(request, context));
}
