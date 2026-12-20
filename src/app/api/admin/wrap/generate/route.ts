import type { NextRequest } from "next/server";
import { generateWrap, withAdminWrap } from "@/lib/wrap/admin";

export function POST(request: NextRequest) {
  return withAdminWrap(request, "wrap.edit", (context) =>
    generateWrap(context, request),
  );
}
