import type { NextRequest } from "next/server";
import { generateAdminWrap } from "@/lib/wrap/admin-write";

export function POST(request: NextRequest) {
  return generateAdminWrap(request);
}
