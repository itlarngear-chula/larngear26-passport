import type { NextRequest } from "next/server";
import { camperRequest } from "@/lib/admin/campers";
import { adjustment } from "@/lib/gear/admin";
export async function POST(request: NextRequest) {
  return camperRequest(request, "gear.write", (admin) =>
    adjustment(request, admin.id),
  );
}
