import type { NextRequest } from "next/server";
import { listWrap, withAdminWrap } from "@/lib/wrap/admin";

export function GET(request: NextRequest) {
  return withAdminWrap(request, "wrap.edit", listWrap);
}
