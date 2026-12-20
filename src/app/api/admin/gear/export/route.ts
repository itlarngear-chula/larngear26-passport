import type { NextRequest } from "next/server";
import { camperRequest } from "@/lib/admin/campers";
import { exportGear } from "@/lib/gear/export";

export function GET(request: NextRequest) {
  return camperRequest(request, "gear.read", () => exportGear(request));
}
