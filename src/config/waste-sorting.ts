/** Rules of the Waste Sorting game. Change the numbers here only. */

/** Points for one item. "missed": it fell past the bins without being sorted. */
export const OUTCOME_SCORES = {
  correct: 100,
  wrong: -50,
  missed: -50,
} as const;

export type SortOutcome = keyof typeof OUTCOME_SCORES;

/** The numbers shown before a round starts: 3, 2, 1. */
export const COUNTDOWN_FROM = 3;

/** Length of a round. The server uses the same number. */
export const ROUND_SECONDS = 30;

/** Rounds a camper can play in one day (Asia/Bangkok). Set by the server. */
export const PLAYS_PER_DAY = 3;

/** The bins, from left to right. Pictures: /images/waste-sorting/bin-<id>.webp */
export const WASTE_BINS = [
  { id: "general", label: "ขยะทั่วไป" },
  { id: "recycle", label: "รีไซเคิล" },
  { id: "organic", label: "ขยะเปียก" },
] as const;

export type WasteBin = (typeof WASTE_BINS)[number]["id"];

export type WasteItem = { id: string; label: string; bin: WasteBin };

/** Every item and the bin it belongs in. Pictures: /images/waste-sorting/<id>.webp */
export const WASTE_ITEMS: ReadonlyArray<WasteItem> = [
  { id: "cup", label: "แก้วพลาสติก", bin: "general" },
  { id: "chips", label: "ซองขนม", bin: "general" },
  { id: "tissue", label: "ทิชชู่", bin: "general" },
  { id: "mask", label: "หน้ากากอนามัย", bin: "general" },
  { id: "plate", label: "จานแตก", bin: "general" },
  { id: "bottle", label: "ขวดพลาสติก", bin: "recycle" },
  { id: "can", label: "กระป๋อง", bin: "recycle" },
  { id: "milk", label: "กล่องนม", bin: "recycle" },
  { id: "cardboard", label: "กล่องลัง", bin: "recycle" },
  { id: "paper", label: "กระดาษสี", bin: "recycle" },
  { id: "banana", label: "เปลือกกล้วย", bin: "organic" },
  { id: "apple", label: "แกนแอปเปิ้ล", bin: "organic" },
  { id: "bone", label: "กระดูกไก่", bin: "organic" },
  { id: "watermelon", label: "เปลือกแตงโม", bin: "organic" },
  { id: "vegetable", label: "เศษผัก", bin: "organic" },
];

// How the items fall. A round starts with the first number and slowly moves to
// the second. Change these to make the game easier or harder.

/** Time from where an item appears down to the bins. */
export const FALL_MS = { start: 6000, end: 4500 };

/** Time between two new items. */
export const SPAWN_GAP_MS = { start: 1500, end: 950 };

/** No new items at the very end, when there is no time left to sort them. */
export const LAST_SPAWN_MS = 28_000;
