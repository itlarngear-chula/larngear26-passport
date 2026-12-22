import { authDatabase } from "@/lib/auth/session";

/**
 * Campers poll every few seconds, so one refresh serves all of them for this
 * long. Per server instance: each instance refreshes on its own.
 */
export const LEADERBOARD_TTL_MS = 3_000;

export interface LeaderboardHouse {
  rank: number;
  houseId: string;
  houseName: string;
  themeKey: string | null;
  gear: number;
}

export interface LeaderboardResponse {
  houses: Array<LeaderboardHouse>;
  /** The caller's house, from the session; null when the camper has none. */
  ownHouseId: string | null;
}

export interface LeaderboardDbRow {
  house_id: string;
  house_name: string;
  theme_key: string | null;
  gear: number;
  rank: number;
}

const LEADERBOARD_SELECT = "house_id,house_name,theme_key,gear,rank";

/** Explicit projection: view columns only, in contract order. */
export function mapLeaderboardRow(row: LeaderboardDbRow): LeaderboardHouse {
  return {
    rank: row.rank,
    houseId: row.house_id,
    houseName: row.house_name,
    themeKey: row.theme_key,
    gear: row.gear,
  };
}

export async function fetchLeaderboard(
  database = authDatabase(),
): Promise<Array<LeaderboardHouse>> {
  // Houses on the same Gear go in the order they reached it; the name only
  // settles exact ties, such as houses still on 0 that never changed.
  const { data, error } = await database
    .from("gear_leaderboard")
    .select(LEADERBOARD_SELECT)
    .order("rank", { ascending: true })
    .order("reached_at", { ascending: true })
    .order("house_name", { ascending: true });

  if (error) throw new Error("Could not load leaderboard");

  const rows = (data ?? []) as unknown as Array<LeaderboardDbRow>;
  return rows.map(mapLeaderboardRow);
}

let cached: { value: Array<LeaderboardHouse>; expiresAt: number } | undefined;
let pending: Promise<Array<LeaderboardHouse>> | undefined;

/** The ranking is the same for everyone, so one in-process copy serves every camper. */
export async function getLeaderboard(): Promise<Array<LeaderboardHouse>> {
  if (cached && Date.now() < cached.expiresAt) return cached.value;
  pending ??= fetchLeaderboard()
    .then((value) => {
      cached = { value, expiresAt: Date.now() + LEADERBOARD_TTL_MS };
      return value;
    })
    .finally(() => {
      pending = undefined;
    });
  return pending;
}
