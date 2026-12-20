import { ApiError } from "@/lib/api/request";
import type { LeaderboardResponse } from "@/types/leaderboard";
import {
  LIVE_START_GEAR,
  MOCK_OWN_HOUSE_ID,
  MOCK_HOUSES,
  getFixture,
  isMockScenario,
  type MockScenario,
} from "./fixtures";

/**
 * In-browser stand-in for /api/leaderboard. "live" changes balances on every
 * fetch, and the camper's house climbs to rank 1 after a few refreshes, so the
 * change highlight and the confetti can be checked by hand.
 */
export function createLeaderboardMock(scenario: MockScenario, latencyMs = 300) {
  const gear = [...LIVE_START_GEAR];
  const ownIndex = MOCK_HOUSES.findIndex(
    (house) => house.houseId === MOCK_OWN_HOUSE_ID,
  );
  let fetches = 0;

  return {
    async getLeaderboard(): Promise<LeaderboardResponse> {
      if (scenario === "loading") return new Promise(() => {});
      await new Promise((resolve) => setTimeout(resolve, latencyMs));
      if (scenario === "error") throw new ApiError("INTERNAL_ERROR", 500);
      if (scenario !== "live") return getFixture(scenario);

      fetches += 1;
      if (fetches > 1) {
        const index = fetches % gear.length;
        gear[index] += 150;
        gear[ownIndex] += 400;
      }
      return getFixture("normal", gear);
    },
  };
}

/**
 * Set NEXT_PUBLIC_LEADERBOARD_MOCK to one of MOCK_SCENARIOS (see fixtures.ts).
 * Unset means the real API. Never on in production builds.
 */
const MOCK_FLAG = process.env.NEXT_PUBLIC_LEADERBOARD_MOCK;

export const leaderboardMock =
  process.env.NODE_ENV !== "production" && isMockScenario(MOCK_FLAG)
    ? createLeaderboardMock(MOCK_FLAG)
    : null;
