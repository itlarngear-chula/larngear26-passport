import type { NextRequest } from "next/server";
import { uploadWrapPhoto } from "@/lib/wrap/media-upload";

export function POST(request: NextRequest) {
  return uploadWrapPhoto(request);
}
