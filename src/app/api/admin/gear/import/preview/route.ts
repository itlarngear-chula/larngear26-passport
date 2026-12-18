import type { NextRequest } from "next/server";
import { camperRequest } from "@/lib/admin/campers";
import { preview } from "@/lib/gear/admin";
export async function POST(request: NextRequest) {
  return camperRequest(request, "gear.write", (admin) =>
    preview(request, admin.id),
  );
}
