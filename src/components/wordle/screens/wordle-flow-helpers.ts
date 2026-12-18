import type {
  WordleDayNumber,
  WordleDayStatus,
  WordleStatusResponse,
} from "@/types/wordle";

/** Picks the best default day to focus: currentDay -> first open -> latest answered -> Day 1. */
export function resolveInitialWordleDay(
  status: WordleStatusResponse,
): WordleDayNumber {
  if (status.currentDay) {
    const match = status.days.find((d) => d.day === status.currentDay);
    if (match) return match.day;
  }
  const openDay = status.days.find((d) => d.state === "open");
  if (openDay) return openDay.day;

  for (let i = status.days.length - 1; i >= 0; i -= 1) {
    if (status.days[i].state === "answered") {
      return status.days[i].day;
    }
  }
  return status.days[0]?.day ?? 1;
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
  const formatted = new Intl.DateTimeFormat("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Bangkok",
  }).format(new Date(ms));
  return `${formatted} น.`;
}
