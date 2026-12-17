import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  DECORATION_ART,
  TREE_SLOTS,
  placeMessages,
} from "@/components/messages/tree-layout";
import { withOwnMessage } from "@/lib/api/messages";
import {
  DECORATIONS,
  TREE_MAX_MESSAGES,
  type Decoration,
  type TreeMessage,
} from "@/types/message";

function message(id: string, isOwn = false): TreeMessage {
  return { id, decoration: "bell", name: id, content: id, isOwn };
}

function others(count: number) {
  return Array.from({ length: count }, (_, i) => message(`other-${i}`));
}

function slotsById(messages: Array<TreeMessage>) {
  return new Map(
    placeMessages(messages).map(({ message, slot }) => [message.id, slot]),
  );
}

test("there is one slot for every message a tree can hold", () => {
  assert.equal(TREE_SLOTS.length, TREE_MAX_MESSAGES);
});

test("every decoration has an image file", () => {
  for (const decoration of DECORATIONS) {
    const { src } = DECORATION_ART[decoration];
    assert.ok(existsSync(`public${src}`), src);
  }
});

test("the camper's own message always takes the first slot", () => {
  const slots = slotsById([...others(5), message("own", true)]);
  assert.equal(slots.get("own"), 0);
});

test("no two messages share a slot", () => {
  for (let count = 0; count <= TREE_MAX_MESSAGES; count++) {
    const slots = [...slotsById(others(count)).values()];
    assert.equal(slots.length, count);
    assert.equal(new Set(slots).size, count);
    assert.ok(slots.every((slot) => slot < TREE_SLOTS.length));
  }
});

test("posting never moves the other decorations", () => {
  for (let count = 0; count <= TREE_MAX_MESSAGES; count++) {
    const before = { messages: others(count), hasPostedToday: false };
    const after = withOwnMessage(before, message("own", true));
    const slotsBefore = slotsById(before.messages);
    const slotsAfter = slotsById(after.messages);

    assert.equal(slotsAfter.get("own"), 0);
    for (const [id, slot] of slotsAfter) {
      if (id !== "own") assert.equal(slot, slotsBefore.get(id), id);
    }
  }
});

test("messages past the limit are left out", () => {
  assert.equal(placeMessages(others(30)).length, TREE_MAX_MESSAGES);
});

test("a decoration this version does not know is skipped", () => {
  const unknown = { ...message("new"), decoration: "star" as Decoration };
  const slots = slotsById([message("a"), unknown, message("b")]);
  assert.deepEqual([...slots.keys()], ["a", "b"]);
});
