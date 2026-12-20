import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { matchRouteGroup } from "@/config/routes";
import { WASTE_BINS, WASTE_ITEMS } from "@/config/waste-sorting";

const hasPicture = (name: string) =>
  existsSync(`public/images/waste-sorting/${name}.webp`);

test("there are 15 different items, 5 for each bin", () => {
  assert.equal(new Set(WASTE_ITEMS.map(({ id }) => id)).size, 15);
  for (const { id } of WASTE_BINS)
    assert.equal(WASTE_ITEMS.filter(({ bin }) => bin === id).length, 5);
});

test("every item and bin has a picture", () => {
  for (const { id } of WASTE_ITEMS) assert.ok(hasPicture(id), id);
  for (const { id } of WASTE_BINS) assert.ok(hasPicture(`bin-${id}`), id);
});

test("only a camper can open the game", () => {
  assert.equal(matchRouteGroup("/games/waste-sorting"), "camper");
});
