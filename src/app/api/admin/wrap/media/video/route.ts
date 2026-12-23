import type { NextRequest } from "next/server";
import { createWrapVideoUpload } from "@/lib/wrap/media-upload";

export function POST(request: NextRequest) {
  return createWrapVideoUpload(request);
}
