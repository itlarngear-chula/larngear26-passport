export type GearFormulaConfig = Readonly<{
  wordle_daily_cap: number;
  wordle_bonus_cap: number;
  waste_sorting_cap: number;
  badge_cap: number;
  mini_game_total_cap: number;
  waste_sorting_reference_score: number;
  badge_booth_count: number;
  rounding_step: number;
}>;

type BadgeScan = Readonly<{ camperId: string; boothId: string }>;

function wholeNumber(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("Expected a nonnegative safe integer");
  }
  return BigInt(value);
}

export function createGearFormulas(config: GearFormulaConfig) {
  const {
    wordle_daily_cap: dailyCap,
    wordle_bonus_cap: bonusCap,
    waste_sorting_cap: wasteCap,
    badge_cap: badgeCap,
    mini_game_total_cap: totalCap,
    waste_sorting_reference_score: referenceScore,
    badge_booth_count: boothCount,
    rounding_step: step,
  } = config;

  const constants = [
    dailyCap,
    bonusCap,
    wasteCap,
    badgeCap,
    totalCap,
    referenceScore,
    boothCount,
    step,
  ];
  if (constants.some((value) => !Number.isSafeInteger(value) || value <= 0)) {
    throw new RangeError(
      "Gear scoring configuration requires positive safe integers",
    );
  }

  function target(cap: number, numerator: bigint, denominator: bigint) {
    if (denominator === BigInt(0)) return 0;
    const unit = BigInt(step);
    // Round the exact ratio to the nearest step, with half steps rounded up.
    const divisor = denominator * unit;
    const rounded =
      ((BigInt(2) * BigInt(cap) * numerator + divisor) /
        (BigInt(2) * divisor)) *
      unit;
    return rounded >= BigInt(cap) ? cap : Number(rounded);
  }

  function badgeFromUniqueCount(houseMembers: number, uniqueScans: number) {
    return target(
      badgeCap,
      wholeNumber(uniqueScans),
      wholeNumber(houseMembers) * BigInt(boothCount),
    );
  }

  return {
    badgeFromUniqueCount,
    wordleDaily(houseMembers: number, correctCampers: number) {
      return target(
        dailyCap,
        wholeNumber(correctCampers),
        wholeNumber(houseMembers),
      );
    },

    wordleBonus(houseMembers: number, solvedCampers: number) {
      return target(
        bonusCap,
        wholeNumber(solvedCampers),
        wholeNumber(houseMembers),
      );
    },

    // Each inner array contains the completed plays of one distinct house member.
    // Omitted members contribute zero through the full-house denominator.
    wasteSorting(
      houseMembers: number,
      scoresByCamper: ReadonlyArray<ReadonlyArray<number>>,
    ) {
      const members = wholeNumber(houseMembers);
      if (houseMembers === 0) return 0;
      if (scoresByCamper.length > houseMembers) {
        throw new RangeError(
          "Waste Sorting scores exceed the number of house members",
        );
      }
      let scoreSum = BigInt(0);
      for (const scores of scoresByCamper) {
        if (scores.length > 3)
          throw new RangeError("Expected at most three plays per camper");
        let best = 0;
        for (const score of scores) {
          wholeNumber(score);
          best = Math.max(best, score);
        }
        scoreSum += BigInt(Math.min(best, referenceScore));
      }
      return target(wasteCap, scoreSum, members * BigInt(referenceScore));
    },

    // The caller supplies scans belonging to the house members.
    badge(houseMembers: number, scans: ReadonlyArray<BadgeScan>) {
      const boothsByCamper = new Map<string, Set<string>>();
      let uniqueScans = 0;
      for (const { camperId, boothId } of scans) {
        const booths = boothsByCamper.get(camperId) ?? new Set<string>();
        if (!booths.has(boothId)) {
          booths.add(boothId);
          uniqueScans++;
        }
        boothsByCamper.set(camperId, booths);
      }
      return badgeFromUniqueCount(houseMembers, uniqueScans);
    },
  };
}
