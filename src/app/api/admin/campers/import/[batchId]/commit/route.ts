import type { NextRequest } from "next/server";

import { commitCamperImport } from "@/lib/admin/camper-import";
import { adminJson, camperRequest, requireUuid } from "@/lib/admin/campers";

export function POST(
  request: NextRequest,
  { params }: { params: Promise<{ batchId: string }> },
) {
  return camperRequest(request, "campers.import", async (admin) => {
    const { batchId } = await params;
    return adminJson(
      await commitCamperImport(admin, requireUuid(batchId, "batchId")),
    );
  });
}
