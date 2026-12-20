import type { NextRequest } from "next/server";
import { updateSettings, withAdminWrap } from "@/lib/wrap/admin";

export function PATCH(request: NextRequest) {
  return withAdminWrap(request, "wrap.publish", (context) =>
    updateSettings(context, request),
  );
}
