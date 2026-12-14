import type { NextRequest } from "next/server";
import { listTargets, withAdminMessages } from "@/lib/messages/admin";

export function GET(request: NextRequest) {
  return withAdminMessages(request, listTargets);
}
