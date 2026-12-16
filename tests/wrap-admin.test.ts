import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMIN_WRAP_LIMITS,
  markOverriddenField,
  validateAdminSlides,
} from "@/components/wrap/admin/wrap-admin-validation";
import { MOCK_WRAP_HOUSES, createMockHouseSlides } from "@/mocks/wrap/fixtures";

test("validateAdminSlides accepts valid 7-slide house snapshot and null stats", () => {
  const slides = createMockHouseSlides(MOCK_WRAP_HOUSES[0], 0);
  assert.deepEqual(validateAdminSlides(slides), {});

  const withNullBadges = slides.map((s) =>
    s.type === "badges" ? { ...s, count: null } : s,
  );
  assert.deepEqual(validateAdminSlides(withNullBadges), {});
});

test("validateAdminSlides rejects negative stats, blank/over-length staff letter, and invalid days", () => {
  const errors = validateAdminSlides([
    { id: "s1", type: "camp_intro", days: 0, houseName: "   " },
    { id: "s2", type: "badges", count: -5 },
    { id: "s3", type: "game_score", points: 12.5 },
    {
      id: "s4",
      type: "staff_letter",
      text: "ก".repeat(ADMIN_WRAP_LIMITS.staffLetterTextMax + 1),
      signoff: "\u200B",
    },
  ]);

  assert.ok(errors["s1.days"]);
  assert.ok(errors["s1.houseName"]);
  assert.ok(errors["s2.count"]);
  assert.ok(errors["s3.points"]);
  assert.ok(errors["s4.text"]);
  assert.ok(errors["s4.signoff"]);
});

test("markOverriddenField appends unique field names without duplicating", () => {
  assert.deepEqual(markOverriddenField(undefined, "count"), ["count"]);
  assert.deepEqual(markOverriddenField(["count"], "count"), ["count"]);
  assert.deepEqual(markOverriddenField(["count"], "text"), ["count", "text"]);
});
