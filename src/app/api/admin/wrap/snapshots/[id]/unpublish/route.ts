import type { NextRequest } from "next/server";
import { writeWrapSnapshot } from "@/lib/wrap/admin-write";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return writeWrapSnapshot(request, (await params).id, "unpublish");
}
