import type { NextRequest } from "next/server";
import { camperRequest } from "@/lib/admin/campers";
import { baseEntry } from "@/lib/gear/admin";
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ houseId: string; base: string }> },
) {
  const route = await context.params;
  return camperRequest(request, "gear.write", (admin) =>
    baseEntry(request, admin.id, route.houseId, route.base),
  );
}
