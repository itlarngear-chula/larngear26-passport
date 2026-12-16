import assert from "node:assert/strict";
import { test } from "node:test";
import { DECORATIONS, parsePostMessage } from "../src/config/message-rules.ts";

test("accepts every supported decoration and normalizes only the text fields", () => {
  for (const decoration of DECORATIONS) {
    assert.deepEqual(
      parsePostMessage({
        decoration,
        name: "  Camper ",
        content: " hi\n😀 ",
        authorId: "ignored",
      }),
      { ok: true, value: { decoration, name: "Camper", content: "hi\n😀" } },
    );
  }
});

test("returns per-field errors for an invalid decoration, blank name and missing content", () => {
  assert.deepEqual(parsePostMessage({ decoration: "star", name: " \u00a0 " }), {
    ok: false,
    details: {
      decoration: "Please choose a decoration.",
      name: "Name is required.",
      content: "Message is required.",
    },
  });
  assert.equal(parsePostMessage(null).ok, false);
});

test("uses UTF-16 length limits after trimming", () => {
  assert.equal(
    parsePostMessage({
      decoration: "bell",
      name: " " + "😀".repeat(5),
      content: "😀".repeat(60) + " ",
    }).ok,
    true,
  );
  assert.deepEqual(
    parsePostMessage({
      decoration: "bell",
      name: "😀".repeat(6),
      content: "😀".repeat(61),
    }),
    {
      ok: false,
      details: {
        name: "Name must be at most 10 characters.",
        content: "Message must be at most 120 characters.",
      },
    },
  );
});

test("rejects strings PostgreSQL cannot store", () => {
  assert.deepEqual(
    parsePostMessage({
      decoration: "bell",
      name: "x\u0000",
      content: "\uD800",
    }),
    {
      ok: false,
      details: {
        name: "Name contains an unsupported character.",
        content: "Message contains an unsupported character.",
      },
    },
  );
});

test("rejects text made only of invisible formatting and whitespace", () => {
  const result = parsePostMessage({
    decoration: "sock",
    name: "\u200b",
    content: " \u200d ",
  });
  assert.deepEqual(result, {
    ok: false,
    details: { name: "Name is required.", content: "Message is required." },
  });
});
