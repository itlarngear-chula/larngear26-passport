import {
  WordleApiError,
  type WordleDayNumber,
  type WordleDayStatus,
  type WordleStatusResponse,
} from "@/types/wordle";

export const ACTIVE_WORDLE_MAX_DAY = 3;

/**
 * Submit errors that mean the cached status is out of date (the day opened,
 * closed or was answered elsewhere). The flow refetches status after these so
 * the board matches the server without a reload.
 */
const STALE_STATUS_ERROR_CODES = new Set<string>([
  "NOT_OPEN_YET",
  "ALREADY_ANSWERED",
  "CLOSED",
  "BONUS_LOCKED",
]);

export function shouldRefetchWordleStatus(error: unknown): boolean {
  return (
    error instanceof WordleApiError && STALE_STATUS_ERROR_CODES.has(error.code)
  );
}

/** Filters daily entries to active camp days (Day 1 to Day 3). */
export function getVisibleWordleDays(
  days: ReadonlyArray<WordleDayStatus>,
): Array<WordleDayStatus> {
  return days.filter((d) => d.day <= ACTIVE_WORDLE_MAX_DAY);
}

/** Picks the best default day to focus: currentDay -> first open -> latest answered -> Day 1. */
export function resolveInitialWordleDay(
  status: WordleStatusResponse,
): WordleDayNumber {
  const visibleDays = getVisibleWordleDays(status.days);
  if (status.currentDay) {
    const match = visibleDays.find((d) => d.day === status.currentDay);
    if (match) return match.day;
  }
  const openDay = visibleDays.find((d) => d.state === "open");
  if (openDay) return openDay.day;

  for (let i = visibleDays.length - 1; i >= 0; i -= 1) {
    if (visibleDays[i].state === "answered") {
      return visibleDays[i].day;
    }
  }
  return visibleDays[0]?.day ?? 1;
}

/** Formats daily start CTA label matching Figma ("เริ่มเกม (1/1)" or "ดูผลวันนี้ (0/1)"). */
export function getDailyStartButtonLabel(
  day: WordleDayStatus | undefined,
): string {
  if (!day) return "เริ่มเกม (0/1)";
  if (day.state === "open") return "เริ่มเกม (1/1)";
  if (day.state === "answered") return "ดูผลวันนี้ (0/1)";
  if (day.state === "closed") return "หมดเวลา (0/1)";
  return "ยังไม่เปิด (0/1)";
}

/** Formats Bonus CTA label reflecting locked / unlocked / solved state. */
export function getBonusButtonLabel(
  bonusState: WordleStatusResponse["bonus"]["state"],
): string {
  if (bonusState === "solved") return "Bonus (ผ่านแล้ว)";
  if (bonusState === "unlocked") return "Bonus (เล่นเลย)";
  return "Bonus (ล็อก)";
}

/** Formats spaced preview of typed letters for the daily submit confirmation dialog. */
export function formatSpacedWordlePreview(
  letters: string,
  pattern: ReadonlyArray<number>,
): string {
  const cleaned = letters.toUpperCase().replace(/[^A-Z]/g, "");
  const parts: Array<string> = [];
  let cursor = 0;
  for (const len of pattern) {
    parts.push(cleaned.slice(cursor, cursor + len));
    cursor += len;
  }
  return parts.filter(Boolean).join(" ");
}

/** Formats ISO timestamp to Bangkok HH:mm (e.g. "18:00 น."). */
export function formatBangkokTimeLabel(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "18:00 น.";
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Bangkok",
  }).formatToParts(new Date(ms));
  const hour = parts.find((part) => part.type === "hour")?.value ?? "18";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  return `${hour}:${minute} น.`;
}
