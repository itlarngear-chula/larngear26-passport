import type { NextRequest } from "next/server";
import { updateSnapshot, withAdminWrap } from "@/lib/wrap/admin";

type RouteParams = { params: Promise<{ id: string }> };

export function PATCH(request: NextRequest, { params }: RouteParams) {
  return withAdminWrap(request, "wrap.edit", async (context) =>
    updateSnapshot(context, request, (await params).id),
  );
}
