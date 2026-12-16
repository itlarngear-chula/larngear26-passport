import type { NextRequest } from "next/server";
import { deleteFaq, editFaq, withAdminFaq } from "@/lib/faq/admin";

type RouteParams = { params: Promise<{ id: string }> };

export function PATCH(request: NextRequest, { params }: RouteParams) {
  return withAdminFaq(request, async (context) =>
    editFaq(request, (await params).id, context),
  );
}

export function DELETE(request: NextRequest, { params }: RouteParams) {
  return withAdminFaq(request, async (context) =>
    deleteFaq((await params).id, context),
  );
}
