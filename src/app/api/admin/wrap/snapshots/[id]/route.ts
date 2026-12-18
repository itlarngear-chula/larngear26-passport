import type { NextRequest } from "next/server";
import { writeWrapSnapshot } from "@/lib/wrap/admin-write";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return writeWrapSnapshot(request, (await params).id, "edit");
}
