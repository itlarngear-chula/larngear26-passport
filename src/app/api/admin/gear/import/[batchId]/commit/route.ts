import type { NextRequest } from "next/server";
import { camperRequest } from "@/lib/admin/campers";
import { commit } from "@/lib/gear/admin";
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> },
) {
  const route = await context.params;
  return camperRequest(request, "gear.write", (admin) =>
    commit(request, admin.id, route.batchId),
  );
}
