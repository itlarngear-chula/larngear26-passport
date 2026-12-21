import type { AdminWrapSettings } from "@/types/wrap";

/** Thailand has no daylight saving, so Bangkok time is always UTC+7. */
const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const LOCAL_INPUT = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;

/**
 * "closed": Admins turned Wrap off. "scheduled": turned on, but the opening
 * time has not come yet, so campers still cannot see it. "open": campers can
 * see it now. Matches the check the camper API makes.
 */
export type WrapOpenState = "closed" | "scheduled" | "open";

export function getWrapOpenState(
  settings: AdminWrapSettings,
  now = Date.now(),
): WrapOpenState {
  if (!settings.isOpen) return "closed";
  if (settings.opensAt !== null && Date.parse(settings.opensAt) > now) {
    return "scheduled";
  }
  return "open";
}

/** A stored time as the value of a datetime-local input, in Bangkok time. */
export function toBangkokInput(opensAt: string | null): string {
  if (!opensAt) return "";
  const milliseconds = Date.parse(opensAt);
  if (!Number.isFinite(milliseconds)) return "";
  return new Date(milliseconds + BANGKOK_OFFSET_MS).toISOString().slice(0, 16);
}

/**
 * A datetime-local value, read as Bangkok time, in the form the API takes.
 * Empty means no opening time. Returns undefined when the value is not a
 * complete date and time.
 */
export function fromBangkokInput(value: string): string | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = LOCAL_INPUT.exec(trimmed);
  if (!match) return undefined;
  return `${match[1]}T${match[2]}:${match[3]}:00+07:00`;
}

/** "24 ธ.ค. 69 23:59 น." in Bangkok time. */
export function formatBangkokTime(opensAt: string): string {
  const formatted = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(opensAt));
  return `${formatted} น.`;
}
