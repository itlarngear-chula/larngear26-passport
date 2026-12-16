export {
  WRAP_HOUSE_THEMES,
  resolveWrapHouseTheme,
} from "@/mocks/wrap/fixtures";

/**
 * Formats Wrap stat numbers with thousands separators (e.g. 7,890).
 * Always returns "0" for zero and "" for null/invalid values (never NaN/undefined).
 */
export function formatWrapNumber(value: number | null | undefined): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "";
  return Math.trunc(value).toLocaleString("en-US");
}
