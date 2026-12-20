import { MOCK_CAMPER } from "@/lib/auth/mock";
import type { CamperProfile } from "@/types/camper";
import type { HouseDetail, HouseMember } from "@/types/house";

/**
 * Fixture sets for the camper/house mock, picked with NEXT_PUBLIC_CAMPER_MOCK:
 *   normal        - onboarded camper in a house of 12
 *   new           - onboarding not done yet (no displayName), house of 12
 *   empty-members - has a house, member list is empty
 *   large-house   - house of 125, so the list needs several pages
 *   no-house      - no house assigned (profile.house and getMyHouse are null)
 *   error         - every call fails with 500 INTERNAL_ERROR
 */
export const MOCK_SCENARIOS = [
  "normal",
  "new",
  "empty-members",
  "large-house",
  "no-house",
  "error",
] as const;

export type MockScenario = (typeof MOCK_SCENARIOS)[number];

export function isMockScenario(value: unknown): value is MockScenario {
  return (
    typeof value === "string" &&
    (MOCK_SCENARIOS as ReadonlyArray<string>).includes(value)
  );
}

export type MockFixture = {
  profile: CamperProfile;
  house: HouseDetail | null;
  /** Housemates other than the camper; the camper is added from `profile`. */
  housemates: Array<HouseMember>;
  /** False for empty-members: the list stays empty, even without the camper. */
  listMembers: boolean;
  fail: boolean;
};

const ONBOARDED_PROFILE: CamperProfile = {
  id: MOCK_CAMPER.id,
  lgId: MOCK_CAMPER.lgId,
  firstName: MOCK_CAMPER.firstName,
  lastName: MOCK_CAMPER.lastName,
  nickname: MOCK_CAMPER.nickname,
  displayName: "ลานเกียร์ น่ารัก",
  avatarKey: "preset:dog-1",
  department: "วิศวกรรมคอมพิวเตอร์ (CP&CEDT)",
  bio: "อยากรู้ดูใต้เม้น",
  onboardingCompleted: true,
  onboardingCompletedAt: "2026-12-12T10:00:00.000Z",
};

const NEW_PROFILE: CamperProfile = {
  ...ONBOARDED_PROFILE,
  displayName: null,
  avatarKey: null,
  department: null,
  bio: null,
  onboardingCompleted: false,
  onboardingCompletedAt: null,
};

export const MOCK_HOUSE: HouseDetail = {
  // Same id as the mock session's houseId, so the two agree.
  id: MOCK_CAMPER.houseId ?? "00000000-0000-4000-8000-000000000001",
  name: "House 1",
  color: "#009440",
  themeKey: "house-1",
  description: "บ้านหลังที่ 1 แห่งค่ายลานเกียร์ครั้งที่ 26",
  motto: "ก้าวไปข้างหน้าพร้อมกัน",
  imageReference: "/images/houses/house-1.png",
};

const AVATARS = ["preset:dog-1", "preset:cat-1", "preset:bear-1", null];

/** Deterministic housemates. Every 10th has no displayName (sorts last). */
export function makeHousemates(count: number): Array<HouseMember> {
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    return {
      id: `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`,
      displayName:
        n % 10 === 0 ? null : `เพื่อนบ้าน ${String(n).padStart(3, "0")}`,
      avatarKey: AVATARS[i % AVATARS.length],
    };
  });
}

export function getFixture(scenario: MockScenario): MockFixture {
  const base: MockFixture = {
    profile: ONBOARDED_PROFILE,
    house: MOCK_HOUSE,
    housemates: makeHousemates(11),
    listMembers: true,
    fail: false,
  };
  switch (scenario) {
    case "normal":
      return base;
    case "new":
      return { ...base, profile: NEW_PROFILE };
    case "empty-members":
      return { ...base, housemates: [], listMembers: false };
    case "large-house":
      return { ...base, housemates: makeHousemates(124) };
    case "no-house":
      return { ...base, house: null, housemates: [] };
    case "error":
      return { ...base, fail: true };
  }
}
