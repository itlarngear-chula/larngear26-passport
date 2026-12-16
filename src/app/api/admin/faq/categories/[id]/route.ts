import type { NextRequest } from "next/server";
import { deleteCategory, editCategory, withAdminFaq } from "@/lib/faq/admin";

type RouteParams = { params: Promise<{ id: string }> };

export function PATCH(request: NextRequest, { params }: RouteParams) {
  return withAdminFaq(request, async (context) =>
    editCategory(request, (await params).id, context),
  );
}

export function DELETE(request: NextRequest, { params }: RouteParams) {
  return withAdminFaq(request, async (context) =>
    deleteCategory((await params).id, context),
  );
}
