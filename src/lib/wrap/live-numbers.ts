import { authDatabase } from "@/lib/auth/session";
import type { WrapLeaderboardEntry, WrapNumbers } from "@/types/wrap";

/** Per server instance, so many campers opening the Wrap share one read. */
export const WRAP_NUMBERS_TTL_MS = 30_000;

interface WrapHouseStats {
  house_id: string;
  house_name: string;
  message_count: number | string;
  camp_days: number | null;
}

interface WrapGearTotal {
  house_id: string;
  house_name: string;
  theme_key: string | null;
  gear: number | string;
}

export interface WrapHouseNumbers extends WrapNumbers {
  houseId: string;
  houseName: string;
}

/** Every house's total Gear, highest first, marking the house being built. */
export function buildWrapLeaderboard(
  totals: ReadonlyArray<WrapGearTotal>,
  houseId: string,
): Array<WrapLeaderboardEntry> {
  return totals.map((total) => ({
    houseId: total.house_id,
    houseName: total.house_name,
    themeKey: total.theme_key,
    // bigint arrives as a number or, past 2^53, a string.
    points: Number(total.gear),
    isMine: total.house_id === houseId,
  }));
}

/** Reads the Wrap numbers of every house straight from the database. */
export async function readWrapNumbers(
  database = authDatabase(),
): Promise<Array<WrapHouseNumbers>> {
  const [stats, badges, gear] = await Promise.all([
    database.rpc("read_wrap_house_stats", { p_house_id: null }),
    database.from("badge_house_totals").select("house_id,unique_scans"),
    database
      .from("gear_leaderboard")
      .select("house_id,house_name,theme_key,gear,rank,reached_at")
      .order("rank", { ascending: true })
      .order("reached_at", { ascending: true })
      .order("house_name", { ascending: true }),
  ]);
  if (stats.error || !stats.data) {
    throw new Error("Could not read Wrap statistics", { cause: stats.error });
  }
  // IT-220 can be deployed separately, so a missing view is not an error.
  if (badges.error && !["PGRST205", "42P01"].includes(badges.error.code)) {
    throw new Error("Could not read Wrap badge totals", {
      cause: badges.error,
    });
  }
  if (gear.error || !gear.data) {
    throw new Error("Could not read Wrap Gear balances", { cause: gear.error });
  }

  const houses = stats.data as Array<WrapHouseStats>;
  const totals = gear.data as Array<WrapGearTotal>;
  const badgesByHouse = new Map<string, number>(
    (badges.data ?? []).map((row) => [row.house_id, row.unique_scans]),
  );
  // Every letter hangs on the one camp tree, so all houses show the camp total.
  const messages = houses.reduce(
    (sum, house) => sum + Number(house.message_count),
    0,
  );

  return houses.map((house) => {
    const leaderboard = buildWrapLeaderboard(totals, house.house_id);
    return {
      houseId: house.house_id,
      houseName: house.house_name,
      days: house.camp_days,
      badges: badgesByHouse.get(house.house_id) ?? null,
      // The same balance as this house's row on the live leaderboard.
      points: leaderboard.find((entry) => entry.isMine)?.points ?? 0,
      messages,
      leaderboard,
    };
  });
}

let cached: { value: Array<WrapHouseNumbers>; expiresAt: number } | undefined;

/**
 * The latest numbers for one house, at most 30 seconds old. The Wrap must
 * still open when they cannot be read, so a failure falls back to the last
 * good read, then to `null` (the saved numbers).
 */
export async function getWrapNumbers(
  houseId: string,
  database = authDatabase(),
): Promise<WrapNumbers | null> {
  if (!cached || cached.expiresAt <= Date.now()) {
    try {
      cached = {
        value: await readWrapNumbers(database),
        expiresAt: Date.now() + WRAP_NUMBERS_TTL_MS,
      };
    } catch (error) {
      console.error("Could not refresh Wrap numbers", error);
    }
  }
  const house = cached?.value.find((entry) => entry.houseId === houseId);
  if (!house) return null;
  const { days, badges, points, messages, leaderboard } = house;
  return { days, badges, points, messages, leaderboard };
}
