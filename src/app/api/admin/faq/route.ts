import type { NextRequest } from "next/server";
import { createFaq, listFaqs, withAdminFaq } from "@/lib/faq/admin";

export function GET(request: NextRequest) {
  return withAdminFaq(request, (context) => listFaqs(request, context));
}

export function POST(request: NextRequest) {
  return withAdminFaq(request, (context) => createFaq(request, context));
}
