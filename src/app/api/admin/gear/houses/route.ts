import type { NextRequest } from "next/server";
import { camperRequest } from "@/lib/admin/campers";
import { balances } from "@/lib/gear/admin";
export async function GET(request: NextRequest) {
  return camperRequest(request, "gear.read", () => balances());
}
