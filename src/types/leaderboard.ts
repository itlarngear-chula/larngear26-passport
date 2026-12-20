/** `GET /api/leaderboard` (docs/api/leaderboard.md). */
export interface LeaderboardHouse {
  /** 1-based. Houses with the same Gear share a rank: 1, 1, 3. */
  rank: number;
  houseId: string;
  houseName: string;
  /** `house-1`…`house-8`, or null when the house has no theme. */
  themeKey: string | null;
  gear: number;
}

export interface LeaderboardResponse {
  /** Ordered by rank, then house name. */
  houses: Array<LeaderboardHouse>;
  /** The camper's own house; null when the camper has none. */
  ownHouseId: string | null;
}
