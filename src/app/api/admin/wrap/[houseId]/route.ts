import type { NextRequest } from "next/server";
import { getHouseWrap, withAdminWrap } from "@/lib/wrap/admin";

type RouteParams = { params: Promise<{ houseId: string }> };

export function GET(request: NextRequest, { params }: RouteParams) {
  return withAdminWrap(request, "wrap.edit", async (context) =>
    getHouseWrap(context, (await params).houseId),
  );
}
