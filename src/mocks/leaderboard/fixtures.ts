import type {
  LeaderboardHouse,
  LeaderboardResponse,
} from "@/types/leaderboard";

export const MOCK_SCENARIOS = [
  "normal",
  "tie",
  "zero",
  "large",
  "no_house",
  "no_theme",
  "loading",
  "error",
  "live",
] as const;

export type MockScenario = (typeof MOCK_SCENARIOS)[number];

export function isMockScenario(value: unknown): value is MockScenario {
  return (
    typeof value === "string" &&
    (MOCK_SCENARIOS as ReadonlyArray<string>).includes(value)
  );
}

/** The 8 houses from data/houses-seed.json. */
export const MOCK_HOUSES = [
  "บาซิล",
  "บาซูก้า",
  "บาหมี่",
  "บานาน่า",
  "บาบิโลน",
  "บาเทนเดอร์",
  "บารูเก้",
  "บาบูน",
].map((houseName, index) => ({
  houseId: `00000000-0000-4000-8000-00000000000${index + 1}`,
  houseName,
  themeKey: `house-${index + 1}` as string | null,
}));

/** The mock camper's house (บาหมี่). */
export const MOCK_OWN_HOUSE_ID = MOCK_HOUSES[2].houseId;

const GEAR: Record<
  Exclude<MockScenario, "loading" | "error" | "live">,
  Array<number>
> = {
  normal: [12_305, 9_870, 11_240, 7_650, 10_010, 6_420, 8_300, 5_980],
  // 1, 1, 3 at the top, and 6, 6 lower down.
  tie: [12_000, 12_000, 9_500, 8_200, 7_100, 6_000, 6_000, 4_300],
  zero: [3_200, 0, 1_850, 0, 2_400, 900, 0, 1_100],
  large: [
    987_650, 1_000_000, 845_320, 999_999, 765_400, 512_000, 634_210, 701_005,
  ],
  no_house: [12_305, 9_870, 11_240, 7_650, 10_010, 6_420, 8_300, 5_980],
  no_theme: [12_305, 9_870, 11_240, 7_650, 10_010, 6_420, 8_300, 5_980],
};

/** Same order and rank rule as the view: Gear desc, then name; ties share a rank. */
export function rankHouses(
  houses: Array<Omit<LeaderboardHouse, "rank">>,
): Array<LeaderboardHouse> {
  const sorted = [...houses].sort(
    (a, b) => b.gear - a.gear || a.houseName.localeCompare(b.houseName, "th"),
  );
  return sorted.map((house) => ({
    rank: 1 + sorted.filter((other) => other.gear > house.gear).length,
    ...house,
  }));
}

export function getFixture(
  scenario: MockScenario,
  gear: Array<number> = GEAR[scenario as keyof typeof GEAR] ?? GEAR.normal,
): LeaderboardResponse {
  const houses = MOCK_HOUSES.map((house, index) => ({
    ...house,
    themeKey:
      scenario === "no_theme" && index % 3 === 0 ? null : house.themeKey,
    gear: gear[index],
  }));
  return {
    houses: rankHouses(houses),
    ownHouseId: scenario === "no_house" ? null : MOCK_OWN_HOUSE_ID,
  };
}

export const LIVE_START_GEAR = GEAR.normal;
