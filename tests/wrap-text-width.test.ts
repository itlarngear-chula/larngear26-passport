import assert from "node:assert/strict";
import test from "node:test";
import { alignedLeft } from "@/lib/wrap/text-width";

test("alignedLeft turns an anchor into the left edge of the text", () => {
  assert.equal(alignedLeft(100, 40, "left"), 100);
  assert.equal(alignedLeft(100, 40, "center"), 80);
  assert.equal(alignedLeft(100, 40, "right"), 60);
});
