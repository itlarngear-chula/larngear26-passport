import type { NextRequest } from "next/server";

import { previewCamperImport } from "@/lib/admin/camper-import";
import { adminJson, camperRequest } from "@/lib/admin/campers";

export function POST(request: NextRequest) {
  return camperRequest(request, "campers.import.preview", async (admin) => {
    const preview = await previewCamperImport(request, admin);
    return preview.summary.invalid
      ? adminJson(
          {
            ...preview,
            error: {
              code: "VALIDATION_ERROR",
              details: preview.summary.errors,
            },
          },
          422,
        )
      : adminJson(preview, 201);
  });
}
