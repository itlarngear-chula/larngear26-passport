import type { NextRequest } from "next/server";

import { getCamperImportBatch } from "@/lib/admin/camper-import";
import { adminJson, camperRequest, requireUuid } from "@/lib/admin/campers";

export function GET(
  request: NextRequest,
  { params }: { params: Promise<{ batchId: string }> },
) {
  return camperRequest(request, "campers.import.preview", async (admin) => {
    const { batchId } = await params;
    return adminJson(
      await getCamperImportBatch(admin, requireUuid(batchId, "batchId")),
    );
  });
}
