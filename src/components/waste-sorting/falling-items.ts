import {
  FALL_MS,
  LAST_SPAWN_MS,
  ROUND_SECONDS,
  SPAWN_GAP_MS,
  WASTE_BINS,
  WASTE_ITEMS,
  type SortOutcome,
  type WasteItem,
} from "@/config/waste-sorting";

/**
 * The falling items of one round. No React here, and the only randomness is in
 * createSchedule.
 *
 * x goes from 0 (left) to 1 (right). y goes from 0 (where items appear) to 1
 * (the opening of the bins), so a round is equally hard on every screen.
 */
export type Point = { x: number; y: number };

export type ScheduledItem = {
  id: number;
  item: WasteItem;
  x: number;
  /** Milliseconds after the round started. */
  spawnAt: number;
  fallMs: number;
};

export type FallingItem = ScheduledItem & { y: number };

export type SortResult = {
  itemId: number;
  outcome: SortOutcome;
  /** The bin it landed on: 0, 1 or 2 from the left. */
  binIndex: number;
  at: number;
};

export type Field = {
  /** Milliseconds after the round started. */
  time: number;
  upcoming: Array<ScheduledItem>;
  falling: Array<FallingItem>;
  /** The item under the camper's finger. It does not fall. */
  heldId: number | null;
  /** Every item that is done, in order. Only ever grows. */
  results: Array<SortResult>;
};

/** Items stay this far from the sides, so they are never cut off. */
const SIDE_MARGIN = 0.12;
/** Two items in a row are at least this far apart. */
const MIN_DISTANCE = 0.25;
/** Letting go a little above a bin still counts. */
const DROP_LINE = 0.875;

/** All items of a round, decided before it starts. */
export function createSchedule(
  random: () => number = Math.random,
): Array<ScheduledItem> {
  const schedule: Array<ScheduledItem> = [];
  let bag: Array<WasteItem> = [];
  let spawnAt = 0;

  while (spawnAt <= LAST_SPAWN_MS) {
    const previous = schedule.at(-1);
    // Every item comes once before any comes again, so no bin is left out.
    if (bag.length === 0) {
      bag = shuffle(WASTE_ITEMS, random);
      if (bag[0] === previous?.item) bag.reverse();
    }
    const [item, ...rest] = bag;
    bag = rest;

    const progress = spawnAt / (ROUND_SECONDS * 1000);
    schedule.push({
      id: schedule.length,
      item,
      x: pickX(previous?.x, random),
      spawnAt,
      fallMs: between(FALL_MS, progress),
    });
    spawnAt += between(SPAWN_GAP_MS, progress);
  }
  return schedule;
}

function between({ start, end }: { start: number; end: number }, part: number) {
  return start + (end - start) * part;
}

function shuffle<T>(list: ReadonlyArray<T>, random: () => number): Array<T> {
  return list
    .map((value) => ({ value, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ value }) => value);
}

function pickX(previousX: number | undefined, random: () => number): number {
  const max = 1 - SIDE_MARGIN;
  if (previousX === undefined)
    return SIDE_MARGIN + random() * (max - SIDE_MARGIN);

  // Pick from the space left and right of the previous item, as one line.
  const left = Math.max(0, previousX - MIN_DISTANCE - SIDE_MARGIN);
  const right = Math.max(0, max - previousX - MIN_DISTANCE);
  const picked = random() * (left + right);
  return picked < left
    ? SIDE_MARGIN + picked
    : previousX + MIN_DISTANCE + (picked - left);
}

export function createField(schedule: Array<ScheduledItem>): Field {
  return {
    time: 0,
    upcoming: schedule,
    falling: [],
    heldId: null,
    results: [],
  };
}

/** Moves everything to `time`. Works for any step, also after a long pause. */
export function advance(field: Field, time: number): Field {
  const passedMs = time - field.time;
  const moved = field.falling.map((item) =>
    item.id === field.heldId
      ? item
      : { ...item, y: item.y + passedMs / item.fallMs },
  );
  const spawned = field.upcoming
    .filter((item) => item.spawnAt <= time)
    .map((item) => ({ ...item, y: (time - item.spawnAt) / item.fallMs }));

  const falling = [...moved, ...spawned];
  const isMissed = (item: FallingItem) =>
    item.id !== field.heldId && item.y >= 1;

  return {
    ...field,
    time,
    upcoming: field.upcoming.filter((item) => item.spawnAt > time),
    falling: falling.filter((item) => !isMissed(item)),
    results: [
      ...field.results,
      ...falling.filter(isMissed).map((item) => ({
        itemId: item.id,
        outcome: "missed" as const,
        binIndex: toBinIndex(item.x),
        at: time,
      })),
    ],
  };
}

/** Picks up an item. Only one at a time: a second finger does nothing. */
export function pickUp(field: Field, itemId: number): Field {
  const isFalling = field.falling.some((item) => item.id === itemId);
  if (field.heldId !== null || !isFalling) return field;
  return { ...field, heldId: itemId };
}

export function moveHeld(field: Field, { x, y }: Point): Field {
  return {
    ...field,
    falling: field.falling.map((item) =>
      item.id === field.heldId
        ? { ...item, x: clamp(x, 0, 1), y: Math.max(0, y) }
        : item,
    ),
  };
}

/** Lets go: into the bin below, or it falls on from here if it is too high. */
export function dropHeld(field: Field): Field {
  const held = field.falling.find((item) => item.id === field.heldId);
  if (!held || held.y < DROP_LINE) return { ...field, heldId: null };

  const binIndex = toBinIndex(held.x);
  const isCorrect = WASTE_BINS[binIndex].id === held.item.bin;
  return {
    ...field,
    heldId: null,
    falling: field.falling.filter((item) => item !== held),
    results: [
      ...field.results,
      {
        itemId: held.id,
        outcome: isCorrect ? "correct" : "wrong",
        binIndex,
        at: field.time,
      },
    ],
  };
}

/**
 * The phone took the touch away, for example for a call. The camper did not let
 * go, so the item falls on from above the bins and can be picked up again.
 */
export function cancelHeld(field: Field): Field {
  return {
    ...field,
    heldId: null,
    falling: field.falling.map((item) =>
      item.id === field.heldId
        ? { ...item, y: Math.min(item.y, DROP_LINE) }
        : item,
    ),
  };
}

/** The bins share the width equally, so there is no gap between them. */
function toBinIndex(x: number): number {
  return clamp(Math.floor(x * WASTE_BINS.length), 0, WASTE_BINS.length - 1);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
