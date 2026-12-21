import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatBangkokTime,
  fromBangkokInput,
  getWrapOpenState,
  toBangkokInput,
} from "../src/components/wrap/admin/wrap-open-time.ts";

const now = Date.parse("2026-12-21T13:00:00Z");

test("Wrap that is on but not yet at its opening time is scheduled", () => {
  assert.equal(
    getWrapOpenState(
      { isOpen: true, opensAt: "2026-12-24T16:59:00+00:00" },
      now,
    ),
    "scheduled",
  );
  assert.equal(
    getWrapOpenState({ isOpen: true, opensAt: "2026-12-20T00:00:00Z" }, now),
    "open",
  );
  assert.equal(getWrapOpenState({ isOpen: true, opensAt: null }, now), "open");
  assert.equal(
    getWrapOpenState({ isOpen: false, opensAt: "2026-12-20T00:00:00Z" }, now),
    "closed",
  );
});

test("the opening time is shown and saved in Bangkok time", () => {
  assert.equal(toBangkokInput("2026-12-24T16:59:00+00:00"), "2026-12-24T23:59");
  assert.equal(toBangkokInput(null), "");
  assert.equal(
    fromBangkokInput("2026-12-24T23:59"),
    "2026-12-24T23:59:00+07:00",
  );
  assert.equal(fromBangkokInput(""), null);
  assert.equal(fromBangkokInput("2026-12-24"), undefined);
  assert.equal(
    Date.parse(fromBangkokInput(toBangkokInput("2026-12-24T16:59:00Z"))!),
    Date.parse("2026-12-24T16:59:00Z"),
  );
  assert.match(formatBangkokTime("2026-12-24T16:59:00Z"), /23:59 น\.$/);
});
