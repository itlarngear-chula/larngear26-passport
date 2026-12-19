import { test } from "node:test";
import assert from "node:assert/strict";
import {
  advance,
  cancelHeld,
  createField,
  createSchedule,
  dropHeld,
  moveHeld,
  pickUp,
  type Field,
  type ScheduledItem,
} from "@/components/waste-sorting/falling-items";
import { WASTE_ITEMS } from "@/config/waste-sorting";

/** Falls for 1 second, so y is simply the number of seconds. */
function scheduled(id: number, itemId: string, spawnAt = 0): ScheduledItem {
  const item = WASTE_ITEMS.find((i) => i.id === itemId)!;
  return { id, item, x: 0.5, spawnAt, fallMs: 1000 };
}

/** One cup (general waste, the left bin) in the middle of the screen. */
function cupAt(time: number): Field {
  return advance(createField([scheduled(0, "cup")]), time);
}

const outcomes = (field: Field) =>
  field.results.map(({ itemId, outcome }) => [itemId, outcome]);

// ---- schedule ----

test("a schedule spreads the items over the round", () => {
  for (let i = 0; i < 200; i++) {
    const schedule = createSchedule();
    assert.equal(schedule.length, 23);
    // All 15 come once before any comes again.
    const first = schedule.slice(0, 15).map(({ item }) => item.id);
    assert.equal(new Set(first).size, 15);
    schedule.forEach((item, index) => {
      assert.ok(item.x >= 0.12 && item.x <= 0.88, `x ${item.x}`);
      assert.ok(item.spawnAt <= 28_000);
      if (index === 0) return;
      const previous = schedule[index - 1];
      assert.notEqual(item.item, previous.item);
      assert.ok(item.spawnAt > previous.spawnAt);
      assert.ok(item.fallMs < previous.fallMs);
      assert.ok(Math.abs(item.x - previous.x) > 0.2499);
    });
  }
});

// ---- falling ----

test("items appear on time and fall", () => {
  const start = createField([scheduled(0, "cup"), scheduled(1, "can", 500)]);
  assert.deepEqual(
    advance(start, 400).falling.map(({ id, y }) => [id, y]),
    [[0, 0.4]],
  );
  assert.deepEqual(
    advance(advance(start, 400), 600).falling.map(({ id, y }) => [id, y]),
    [
      [0, 0.6000000000000001],
      [1, 0.1],
    ],
  );
});

test("an item that reaches the bins by itself is missed, once", () => {
  assert.deepEqual(outcomes(cupAt(999)), []);
  const missed = cupAt(1000);
  assert.deepEqual(outcomes(missed), [[0, "missed"]]);
  assert.equal(missed.falling.length, 0);
  assert.equal(advance(missed, 5000).results.length, 1);
});

test("one long step gives the same result as many short ones", () => {
  const start = createField(createSchedule());
  let steps = start;
  for (let time = 0; time <= 20_000; time += 16) steps = advance(steps, time);
  const jump = advance(start, steps.time);
  assert.deepEqual(outcomes(jump), outcomes(steps));
  assert.deepEqual(
    jump.falling.map(({ id }) => id),
    steps.falling.map(({ id }) => id),
  );
});

// ---- sorting ----

test("dropping on a bin is correct or wrong", () => {
  const held = pickUp(cupAt(300), 0);
  const drop = (x: number) => dropHeld(moveHeld(held, { x, y: 1.2 }));
  assert.deepEqual(outcomes(drop(0.1)), [[0, "correct"]]);
  assert.deepEqual(outcomes(drop(0.5)), [[0, "wrong"]]);
  assert.deepEqual(outcomes(drop(0.9)), [[0, "wrong"]]);
  assert.equal(drop(0.1).falling.length, 0);
});

test("every item is correct in its own bin only", () => {
  const centers = { general: 1 / 6, recycle: 3 / 6, organic: 5 / 6 };
  for (const item of WASTE_ITEMS)
    for (const [bin, x] of Object.entries(centers)) {
      const field = pickUp(
        advance(createField([scheduled(0, item.id)]), 100),
        0,
      );
      assert.deepEqual(outcomes(dropHeld(moveHeld(field, { x, y: 1 }))), [
        [0, bin === item.bin ? "correct" : "wrong"],
      ]);
    }
});

test("an item dropped too high falls on and can be picked up again", () => {
  const dropped = dropHeld(moveHeld(pickUp(cupAt(300), 0), { x: 0.2, y: 0.5 }));
  assert.deepEqual(dropped.results, []);
  const later = advance(dropped, 400);
  assert.deepEqual([later.falling[0].x, later.falling[0].y], [0.2, 0.6]);
  assert.equal(pickUp(later, 0).heldId, 0);
});

test("a held item does not fall and is never missed", () => {
  const field = advance(pickUp(cupAt(900), 0), 9000);
  assert.deepEqual(field.results, []);
  assert.equal(field.falling[0].y, 0.9);
});

test("only one item can be held", () => {
  const start = createField([scheduled(0, "cup"), scheduled(1, "can")]);
  const field = pickUp(pickUp(advance(start, 100), 0), 1);
  assert.equal(field.heldId, 0);
});

test("an item that is done cannot be picked up or scored again", () => {
  const done = dropHeld(moveHeld(pickUp(cupAt(300), 0), { x: 0.1, y: 1 }));
  assert.equal(pickUp(done, 0), done);
  assert.equal(dropHeld(done).results.length, 1);
  assert.equal(advance(done, 9000).results.length, 1);
});

test("losing the touch over a bin does not score", () => {
  const field = cancelHeld(moveHeld(pickUp(cupAt(300), 0), { x: 0.5, y: 1.3 }));
  assert.deepEqual(field.results, []);
  const later = advance(field, 310);
  assert.equal(pickUp(later, 0).heldId, 0);
});
