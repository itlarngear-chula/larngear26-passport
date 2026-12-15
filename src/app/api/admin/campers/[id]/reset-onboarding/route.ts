import type { NextRequest } from "next/server";

import {
  adminJson,
  camperRequest,
  changeCamper,
  requireUuid,
} from "@/lib/admin/campers";

export function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return camperRequest(request, "campers.onboarding.reset", async (admin) => {
    const { id } = await params;
    return adminJson({
      camper: await changeCamper(admin, requireUuid(id), "reset-onboarding"),
    });
  });
}
