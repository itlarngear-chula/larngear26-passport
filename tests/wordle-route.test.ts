import assert from "node:assert/strict";
import test from "node:test";
import { matchRouteGroup } from "@/config/routes";

test("Wordle camper route is registered under the camper route group", () => {
  assert.equal(matchRouteGroup("/games/wordle"), "camper");
  assert.equal(matchRouteGroup("/games/wordle/"), "camper");
});
