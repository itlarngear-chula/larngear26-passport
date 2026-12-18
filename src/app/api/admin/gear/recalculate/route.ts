import type { NextRequest } from "next/server";
import { adminJson, camperRequest } from "@/lib/admin/campers";
import { recalculateGear } from "@/lib/gear/recalculate";

export function POST(request: NextRequest) {
  return camperRequest(request, "gear.recalculate", async () =>
    adminJson(await recalculateGear()),
  );
}
