const THAI_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar day in Thailand, e.g. "2026-12-15". The tree resets on it. */
export function thaiDay(date: Date = new Date()): string {
  return THAI_DAY.format(date);
}
