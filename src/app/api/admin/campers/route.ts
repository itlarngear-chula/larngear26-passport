import type { NextRequest } from "next/server";

import { adminJson, camperRequest, findCampers } from "@/lib/admin/campers";

export function GET(request: NextRequest) {
  return camperRequest(request, "campers.read", async () =>
    adminJson(await findCampers(request.nextUrl.searchParams)),
  );
}
