import type { LeaderboardHouse } from "@/types/leaderboard";

export type LeaderboardLayout =
  | {
      kind: "podium";
      podium: Array<LeaderboardHouse>;
      rest: Array<LeaderboardHouse>;
    }
  | { kind: "list"; rest: Array<LeaderboardHouse> };

/**
 * Podium only when the top three are exactly ranks 1, 2, 3 and nobody else
 * shares 3rd. Any tie on the podium falls back to the flat list, so a shared
 * rank is never hidden behind podium heights. Uses `rank`, never the index.
 */
export function getLeaderboardLayout(
  houses: Array<LeaderboardHouse>,
): LeaderboardLayout {
  const top = houses.slice(0, 3);
  const distinctTop =
    top.length === 3 &&
    top.every((house, index) => house.rank === index + 1) &&
    houses.slice(3).every((house) => house.rank > 3);
  return distinctTop
    ? { kind: "podium", podium: top, rest: houses.slice(3) }
    : { kind: "list", rest: houses };
}

/** `12305` -> `12,305`. */
export function formatGear(gear: number): string {
  return gear.toLocaleString("en-US");
}

/** Houses whose Gear or rank differs from the previous response. */
export function getChangedHouseIds(
  previous: Array<LeaderboardHouse> | undefined,
  next: Array<LeaderboardHouse>,
): Set<string> {
  if (!previous) return new Set();
  const before = new Map(previous.map((house) => [house.houseId, house]));
  return new Set(
    next
      .filter((house) => {
        const old = before.get(house.houseId);
        return old && (old.gear !== house.gear || old.rank !== house.rank);
      })
      .map((house) => house.houseId),
  );
}
