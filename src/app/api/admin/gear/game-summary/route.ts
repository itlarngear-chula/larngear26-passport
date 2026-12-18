import type { NextRequest } from "next/server";
import { adminJson, camperRequest } from "@/lib/admin/campers";
import { readGameGearSummary } from "@/lib/gear/recalculate";

export function GET(request: NextRequest) {
  return camperRequest(request, "gear.read", async () =>
    adminJson(await readGameGearSummary()),
  );
}
