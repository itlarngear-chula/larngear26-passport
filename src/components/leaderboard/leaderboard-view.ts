import type { LeaderboardHouse } from "@/types/leaderboard";

export type LeaderboardLayout =
  | {
      kind: "podium";
      podium: Array<LeaderboardHouse>;
      rest: Array<LeaderboardHouse>;
    }
  | { kind: "list"; rest: Array<LeaderboardHouse> };

/**
 * The first three houses stand on the podium whenever there are three, as in
 * the Figma frame. With ties they keep their shared rank (1, 2, 2), and the
 * podium goes by position, so the medal shows the real rank. Fewer than three
 * houses fall back to the flat list.
 */
export function getLeaderboardLayout(
  houses: Array<LeaderboardHouse>,
): LeaderboardLayout {
  return houses.length >= 3
    ? { kind: "podium", podium: houses.slice(0, 3), rest: houses.slice(3) }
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

/** The camper's house moved up to rank 1 (shared or not) since the last response. */
export function reachedFirstPlace(
  previous: Array<LeaderboardHouse> | undefined,
  next: Array<LeaderboardHouse>,
  ownHouseId: string | null,
): boolean {
  if (!previous || !ownHouseId) return false;
  const before = previous.find((house) => house.houseId === ownHouseId);
  const after = next.find((house) => house.houseId === ownHouseId);
  return Boolean(before && after && before.rank > 1 && after.rank === 1);
}
