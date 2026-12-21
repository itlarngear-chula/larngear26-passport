import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatGear,
  getChangedHouseIds,
  getLeaderboardLayout,
  reachedFirstPlace,
} from "@/components/leaderboard/leaderboard-view";
import {
  MOCK_OWN_HOUSE_ID,
  MOCK_SCENARIOS,
  getFixture,
  rankHouses,
} from "@/mocks/leaderboard/fixtures";
import { createLeaderboardMock } from "@/mocks/leaderboard/mock";
import type { LeaderboardHouse } from "@/types/leaderboard";

const house = (rank: number, gear: number, id = `h${rank}-${gear}`) =>
  ({
    rank,
    houseId: id,
    houseName: id,
    themeKey: null,
    gear,
  }) satisfies LeaderboardHouse;

test("podium shows the first three houses, ties included", () => {
  const distinct = [house(1, 30), house(2, 20), house(3, 10), house(4, 5)];
  const layout = getLeaderboardLayout(distinct);
  assert.equal(layout.kind, "podium");
  assert.deepEqual(
    layout.kind === "podium" && layout.podium.map((h) => h.rank),
    [1, 2, 3],
  );
  assert.deepEqual(
    layout.rest.map((h) => h.rank),
    [4],
  );

  // Live data: one house ahead and the other seven tied on 0.
  const tied = [
    house(1, 400),
    ...Array.from({ length: 7 }, (_, i) => house(2, 0, `t${i}`)),
  ];
  const tiedLayout = getLeaderboardLayout(tied);
  assert.equal(tiedLayout.kind, "podium");
  assert.deepEqual(
    tiedLayout.kind === "podium" && tiedLayout.podium.map((h) => h.rank),
    [1, 2, 2],
  );
  assert.equal(tiedLayout.rest.length, 5);

  assert.equal(getLeaderboardLayout([house(1, 1), house(2, 0)]).kind, "list");
});

test("formatGear adds thousands separators", () => {
  assert.equal(formatGear(0), "0");
  assert.equal(formatGear(12_305), "12,305");
  assert.equal(formatGear(1_000_000), "1,000,000");
});

test("getChangedHouseIds flags Gear or rank changes, never the first load", () => {
  const before = [house(1, 30, "a"), house(2, 20, "b"), house(3, 10, "c")];
  assert.equal(getChangedHouseIds(undefined, before).size, 0);
  assert.equal(getChangedHouseIds(before, before).size, 0);

  const after = [house(1, 35, "a"), house(2, 20, "c"), house(3, 15, "b")];
  assert.deepEqual([...getChangedHouseIds(before, after)].sort(), [
    "a",
    "b",
    "c",
  ]);
});

test("rankHouses matches the view: Gear desc, ties share a rank", () => {
  const ranked = rankHouses([
    { houseId: "a", houseName: "ก", themeKey: null, gear: 50 },
    { houseId: "b", houseName: "ข", themeKey: null, gear: 100 },
    { houseId: "c", houseName: "ค", themeKey: null, gear: 100 },
  ]);
  assert.deepEqual(
    ranked.map((h) => [h.houseId, h.rank]),
    [
      ["b", 1],
      ["c", 1],
      ["a", 3],
    ],
  );
});

test("mock fixtures cover the IT-238 scenarios", () => {
  for (const scenario of MOCK_SCENARIOS) {
    if (scenario === "loading" || scenario === "error" || scenario === "live")
      continue;
    const { houses } = getFixture(scenario);
    assert.equal(houses.length, 8, scenario);
  }
  assert.deepEqual(
    getFixture("tie")
      .houses.slice(0, 3)
      .map((h) => h.rank),
    [1, 1, 3],
  );
  assert.ok(getFixture("zero").houses.some((h) => h.gear === 0));
  assert.ok(getFixture("large").houses.every((h) => h.gear >= 100_000));
  assert.equal(getFixture("no_house").ownHouseId, null);
  assert.equal(getFixture("normal").ownHouseId, MOCK_OWN_HOUSE_ID);
  assert.ok(getFixture("no_theme").houses.some((h) => h.themeKey === null));
});

test("mock error rejects, and live mode lifts the own house to rank 1", async () => {
  await assert.rejects(createLeaderboardMock("error", 0).getLeaderboard(), {
    code: "INTERNAL_ERROR",
  });

  const live = createLeaderboardMock("live", 0);
  const own = (response: Awaited<ReturnType<typeof live.getLeaderboard>>) =>
    response.houses.find((h) => h.houseId === MOCK_OWN_HOUSE_ID)?.rank;
  assert.notEqual(own(await live.getLeaderboard()), 1);
  let rank: number | undefined;
  for (let i = 0; i < 6 && rank !== 1; i++)
    rank = own(await live.getLeaderboard());
  assert.equal(rank, 1);
});

test("reachedFirstPlace fires only when the own house climbs to rank 1", () => {
  const second = [house(1, 30, "a"), house(2, 20, "own")];
  const first = [house(1, 35, "own"), house(2, 30, "a")];
  const tiedFirst = [house(1, 30, "a"), house(1, 30, "own")];
  assert.equal(reachedFirstPlace(second, first, "own"), true);
  assert.equal(reachedFirstPlace(second, tiedFirst, "own"), true);
  assert.equal(reachedFirstPlace(first, first, "own"), false);
  assert.equal(reachedFirstPlace(undefined, first, "own"), false);
  assert.equal(reachedFirstPlace(second, first, null), false);
  assert.equal(reachedFirstPlace(first, second, "own"), false);
});
