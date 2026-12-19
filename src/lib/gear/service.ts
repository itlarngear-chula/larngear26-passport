import { authDatabase } from "@/lib/auth/session";
import { CamperApiError, UUID } from "@/lib/admin/campers";
export const gameSources = ["wordle_daily", "waste_sorting"] as const;
// Keep retired sources readable in historical entries.
export const sources = [
  "base_activity",
  ...gameSources,
  "wordle_bonus",
  "badge",
  "manual",
];
export function dbError(
  error: { code: string; message: string } | null,
  missing = "HOUSE_NOT_FOUND",
) {
  if (!error) return;
  if (error.code === "23505")
    throw new CamperApiError(409, "DUPLICATE_OPERATION");
  if (error.code === "P0002") throw new CamperApiError(404, missing);
  if (
    error.code === "P0001" &&
    ["STALE_PREVIEW", "BATCH_ALREADY_COMMITTED"].includes(error.message)
  )
    throw new CamperApiError(409, error.message);
  if (error.code === "23514" && error.message === "Insufficient Gear balance")
    throw new CamperApiError(409, "INSUFFICIENT_GEAR");
  if (["22023", "23514", "22003"].includes(error.code))
    throw new CamperApiError(400, "VALIDATION_ERROR");
  throw new Error("Gear database request failed: " + error.code);
}
export async function setGearTarget(input: {
  houseId: string;
  operationId: string;
  source: (typeof gameSources)[number];
  sourceRef: string;
  targetGear: number;
}) {
  if (
    !gameSources.includes(input.source) ||
    !UUID.test(input.houseId) ||
    !UUID.test(input.operationId) ||
    !/^day-[123]$/.test(input.sourceRef) ||
    !Number.isSafeInteger(input.targetGear) ||
    input.targetGear < 0
  )
    throw new CamperApiError(400, "VALIDATION_ERROR");
  const { data, error } = await authDatabase().rpc("set_gear_target", {
    p_house: input.houseId,
    p_operation: input.operationId,
    p_source: input.source,
    p_ref: input.sourceRef,
    p_target: input.targetGear,
  });
  dbError(error);
  return data;
}
