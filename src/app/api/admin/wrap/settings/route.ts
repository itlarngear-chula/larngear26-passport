import type { NextRequest } from "next/server";
import { writeWrapSettings } from "@/lib/wrap/admin-write";

export function PATCH(request: NextRequest) {
  return writeWrapSettings(request);
}
