import type { NextRequest } from "next/server";
import { restoreFaq, withAdminFaq } from "@/lib/faq/admin";

type RouteParams = { params: Promise<{ id: string }> };

export function POST(request: NextRequest, { params }: RouteParams) {
  return withAdminFaq(request, async (context) =>
    restoreFaq(request, (await params).id, context),
  );
}
