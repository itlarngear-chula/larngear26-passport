import { formatBangkokTime } from "@/components/wrap/admin/wrap-open-time";
import type { AdminWordleWordItem } from "@/types/wordle";

/**
 * What campers see for a word right now. A draft is hidden from campers. A
 * published daily word is live between its opening and closing time, the
 * same check the camper API makes; the bonus word follows Day 3 instead.
 */
export type WordleWordState =
  "draft" | "scheduled" | "open" | "closed" | "bonus";

export interface WordleWordStatus {
  state: WordleWordState;
  /** Short label for the word list. */
  short: string;
  /** Full sentence for the editor header. */
  detail: string;
}

export function getWordleWordStatus(
  word: Pick<
    AdminWordleWordItem,
    "isBonus" | "opensAt" | "closesAt" | "isPublished"
  >,
  now = Date.now(),
): WordleWordStatus {
  if (!word.isPublished)
    return {
      state: "draft",
      short: "ฉบับร่าง",
      detail: "ฉบับร่าง น้องยังไม่เห็นคำนี้",
    };
  if (word.isBonus)
    return {
      state: "bonus",
      short: "ตาม Day 3",
      detail: "ปลดล็อกให้น้องที่ตอบ Day 3 ถูก",
    };
  if (!word.opensAt || !word.closesAt)
    return {
      state: "closed",
      short: "ไม่มีเวลา",
      detail: "ยังไม่ได้ตั้งเวลาเปิด-ปิด น้องยังเล่นไม่ได้",
    };
  const opensAt = Date.parse(word.opensAt);
  const closesAt = Date.parse(word.closesAt);
  if (now < opensAt)
    return {
      state: "scheduled",
      short: "รอเปิด",
      detail: `รอเปิด ${formatBangkokTime(word.opensAt)}`,
    };
  if (now < closesAt)
    return {
      state: "open",
      short: "เปิดอยู่",
      detail: `เปิดให้เล่นอยู่ ปิด ${formatBangkokTime(word.closesAt)}`,
    };
  return {
    state: "closed",
    short: "ปิดแล้ว",
    detail: `ปิดแล้ว เมื่อ ${formatBangkokTime(word.closesAt)}`,
  };
}
