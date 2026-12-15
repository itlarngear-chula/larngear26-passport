import type { NextRequest } from "next/server";

import { houseRequest, listAdminHouses } from "@/lib/admin/houses";

export function GET(request: NextRequest) {
  return houseRequest(request, "campers.read", listAdminHouses);
}
