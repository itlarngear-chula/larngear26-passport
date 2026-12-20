import { leaderboardMock } from "@/mocks/leaderboard/mock";
import type { LeaderboardResponse } from "@/types/leaderboard";
import { apiRequest } from "./request";

const realLeaderboardApi = {
  /** GET /api/leaderboard. Every house with its Gear and rank. */
  getLeaderboard(): Promise<LeaderboardResponse> {
    return apiRequest<LeaderboardResponse>("/api/leaderboard");
  },
};

/** Typed client for /api/leaderboard. Switches to the mock when the flag is set. */
export const leaderboardApi: typeof realLeaderboardApi =
  leaderboardMock ?? realLeaderboardApi;
