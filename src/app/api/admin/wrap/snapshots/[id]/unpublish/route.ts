import type { NextRequest } from "next/server";
import { unpublishSnapshot, withAdminWrap } from "@/lib/wrap/admin";

type RouteParams = { params: Promise<{ id: string }> };

export function POST(request: NextRequest, { params }: RouteParams) {
  return withAdminWrap(request, "wrap.publish", async (context) =>
    unpublishSnapshot(context, (await params).id),
  );
}
