import { createHash, timingSafeEqual } from "node:crypto";
import { adminJson, CamperApiError } from "@/lib/admin/campers";
import { recalculateGear } from "@/lib/gear/recalculate";

function hash(value: string) {
  return createHash("sha256").update(value).digest();
}

export async function POST(request: Request) {
  const secret = process.env.GEAR_CRON_SECRET;
  const authorization = request.headers.get("authorization") ?? "";
  if (
    !secret ||
    !timingSafeEqual(hash(authorization), hash("Bearer " + secret))
  ) {
    return adminJson({ error: { code: "UNAUTHORIZED" } }, 401);
  }

  try {
    return adminJson(await recalculateGear());
  } catch (error) {
    if (error instanceof CamperApiError) {
      return adminJson({ error: { code: error.code } }, error.status);
    }
    console.error("Scheduled Gear recalculation failed", error);
    return adminJson({ error: { code: "INTERNAL_ERROR" } }, 500);
  }
}
