import type { NextRequest } from "next/server";

import {
  getAdminHouse,
  houseRequest,
  patchAdminHouse,
  readHousePatch,
  requireHouseId,
} from "@/lib/admin/houses";

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, { params }: Context) {
  return houseRequest(request, "campers.read", async () => {
    const { id } = await params;
    return getAdminHouse(requireHouseId(id), request.nextUrl.searchParams);
  });
}

export function PATCH(request: NextRequest, { params }: Context) {
  return houseRequest(request, "houses.write", async (adminId) => {
    const { id } = await params;
    return patchAdminHouse(
      adminId,
      requireHouseId(id),
      await readHousePatch(request),
    );
  });
}
