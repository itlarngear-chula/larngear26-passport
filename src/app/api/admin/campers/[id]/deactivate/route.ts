import type { NextRequest } from "next/server";

import {
  adminJson,
  camperRequest,
  changeCamper,
  requireUuid,
  invalidField,
  readAdminJson,
} from "@/lib/admin/campers";

export function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return camperRequest(request, "campers.deactivate", async (admin) => {
    const { id } = await params;

    const body = await readAdminJson(request);
    if (Object.keys(body).some((field) => field !== "reason")) {
      invalidField("body", "Only a reason is accepted.");
    }
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!reason || reason.includes("\0") || Array.from(reason).length > 500) {
      invalidField("reason", "Provide a reason of 1–500 characters.");
    }
    return adminJson({
      camper: await changeCamper(
        admin,
        requireUuid(id),
        "deactivate",
        {},
        reason,
      ),
    });
  });
}
