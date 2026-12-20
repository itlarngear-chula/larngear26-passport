import type { NextRequest } from "next/server";
import { publishSnapshot, withAdminWrap } from "@/lib/wrap/admin";

type RouteParams = { params: Promise<{ id: string }> };

export function POST(request: NextRequest, { params }: RouteParams) {
  return withAdminWrap(request, "wrap.publish", async (context) =>
    publishSnapshot(context, (await params).id),
  );
}
