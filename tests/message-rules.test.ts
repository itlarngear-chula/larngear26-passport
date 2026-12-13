import assert from "node:assert/strict";
import { test } from "node:test";
import {
  proposedMessageRules,
  validateMessageContent,
} from "../src/config/message-rules.ts";

const max = proposedMessageRules.maxContentCharacters;

test("trims outer whitespace while preserving line breaks, emoji and literal markup", () => {
  assert.deepEqual(validateMessageContent("  สวัสดี 😀\n<b>hello</b>  ", max), {
    ok: true,
    content: "สวัสดี 😀\n<b>hello</b>",
  });
});

test("rejects missing, non-string, blank and NUL-containing content", () => {
  assert.deepEqual(validateMessageContent(null, max), {
    ok: false,
    reason: "invalid_type",
  });
  assert.deepEqual(validateMessageContent(" \u00a0\u200b\u3000 ", max), {
    ok: false,
    reason: "empty",
  });
  assert.deepEqual(validateMessageContent("hello\u0000", max), {
    ok: false,
    reason: "invalid_character",
  });
});

test("counts Unicode code points at the proposed character boundary", () => {
  assert.equal(validateMessageContent("😀".repeat(max), max).ok, true);
  assert.deepEqual(validateMessageContent("ก".repeat(max + 1), max), {
    ok: false,
    reason: "too_long",
  });
});
