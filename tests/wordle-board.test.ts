import assert from "node:assert/strict";
import test from "node:test";
import {
  appendWordleLetter,
  buildWordleWordGroups,
  computeWordleKeyStates,
  deleteWordleLetter,
  isWordleInputComplete,
  resolveWordleTileSize,
} from "@/components/wordle/board/wordle-board-layout";

test("buildWordleWordGroups splits multi-word patterns without breaking words and maps feedback", () => {
  // "SEE YOU AT CU" -> [3, 3, 2, 2]
  const groups = buildWordleWordGroups([3, 3, 2, 2], "SEEYOUAT", [
    "correct",
    "present",
    "absent",
  ]);
  assert.equal(groups.length, 4);
  assert.deepEqual(
    groups.map((g) => g.slots.length),
    [3, 3, 2, 2],
  );
  assert.equal(groups[0].slots[0].letter, "S");
  assert.equal(groups[0].slots[0].state, "correct");
  assert.equal(groups[0].slots[1].state, "present");
  assert.equal(groups[0].slots[2].state, "absent");
  assert.equal(groups[1].slots[0].letter, "Y");
  assert.equal(groups[1].slots[0].state, "filled");
  assert.equal(groups[3].slots[0].letter, "");
  assert.equal(groups[3].slots[0].state, "empty");

  // 32-letter multi-word bonus [8, 8, 8, 8]
  const longGroups = buildWordleWordGroups(
    [8, 8, 8, 8],
    "LARNGEARPASSPORTENGINEERCAMPFOUR",
  );
  assert.equal(longGroups.length, 4);
  assert.equal(
    longGroups.reduce((sum, g) => sum + g.slots.length, 0),
    32,
  );
  assert.equal(longGroups[3].slots[7].index, 31);
  assert.equal(longGroups[3].slots[7].letter, "R");
});

test("resolveWordleTileSize uses exact 65x65px for 5-letter Figma board and stays readable up to 32 letters", () => {
  const five = resolveWordleTileSize([5]);
  assert.match(five.tileClass, /w-\[65px\]/);
  assert.match(five.tileClass, /h-\[65px\]/);

  const nine = resolveWordleTileSize([9]);
  assert.match(nine.tileClass, /w-\[35px\]/);

  const bonus32 = resolveWordleTileSize([8, 8, 8, 8]);
  assert.match(bonus32.tileClass, /w-\[39px\]/);

  const elevenSingle = resolveWordleTileSize([11]);
  assert.match(elevenSingle.tileClass, /w-\[30px\]/);
});

test("computeWordleKeyStates keeps best-known precedence (correct > present > absent)", () => {
  const states = computeWordleKeyStates([
    {
      guess: "ABC",
      feedback: ["absent", "present", "correct"],
    },
    {
      guess: "ABC",
      feedback: ["present", "correct", "absent"],
    },
  ]);

  assert.equal(states.A, "present"); // upgraded from absent -> present
  assert.equal(states.B, "correct"); // upgraded from present -> correct
  assert.equal(states.C, "correct"); // never downgraded from correct -> absent
});

test("appendWordleLetter, deleteWordleLetter, and isWordleInputComplete enforce A-Z only and full-word submit", () => {
  assert.equal(appendWordleLetter("AB", "c", 5), "ABC");
  assert.equal(appendWordleLetter("AB", "1", 5), "AB");
  assert.equal(appendWordleLetter("AB", "ก", 5), "AB");
  assert.equal(appendWordleLetter("AB", " ", 5), "AB");
  assert.equal(appendWordleLetter("ABCDE", "F", 5), "ABCDE");
  assert.equal(deleteWordleLetter("ABC"), "AB");
  assert.equal(deleteWordleLetter(""), "");

  assert.equal(isWordleInputComplete("SEEYOUAT", [3, 3, 2, 2]), false);
  assert.equal(isWordleInputComplete("SEEYOUATCU", [3, 3, 2, 2]), true);
});
