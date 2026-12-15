import type { NextRequest } from "next/server";

import {
  adminJson,
  camperRequest,
  changeCamper,
  getCamper,
  parseCamperPatch,
  readAdminJson,
  requireUuid,
} from "@/lib/admin/campers";

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, { params }: Context) {
  return camperRequest(request, "campers.read", async () => {
    const { id } = await params;
    return adminJson({ camper: await getCamper(requireUuid(id)) });
  });
}

export function PATCH(request: NextRequest, { params }: Context) {
  return camperRequest(request, "campers.write", async (admin) => {
    const { id } = await params;
    const changes = parseCamperPatch(await readAdminJson(request), admin);
    return adminJson({
      camper: await changeCamper(admin, requireUuid(id), "update", changes),
    });
  });
}
