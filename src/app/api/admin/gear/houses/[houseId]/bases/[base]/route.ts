import type { NextRequest } from "next/server";
import { camperRequest } from "@/lib/admin/campers";
import { baseEntry, baseTarget } from "@/lib/gear/admin";

type Context = { params: Promise<{ houseId: string; base: string }> };

export async function GET(request: NextRequest, context: Context) {
  const route = await context.params;
  return camperRequest(request, "gear.read", () =>
    baseTarget(route.houseId, route.base),
  );
}

export async function PUT(request: NextRequest, context: Context) {
  const route = await context.params;
  return camperRequest(request, "gear.write", (admin) =>
    baseEntry(request, admin.id, route.houseId, route.base),
  );
}
