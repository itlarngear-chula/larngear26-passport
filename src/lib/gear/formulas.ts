export type GearFormulaConfig = Readonly<{
  wordle_daily_cap: number;
  waste_sorting_cap: number;
  mini_game_total_cap: number;
  waste_sorting_reference_score: number;
  rounding_step: number;
  gear_days: ReadonlyArray<number>;
}>;

export const campGearDays = [1, 2, 3] as const;

function wholeNumber(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("Expected a nonnegative safe integer");
  }
  return BigInt(value);
}

export function createGearFormulas(config: GearFormulaConfig) {
  const {
    wordle_daily_cap: wordleCap,
    waste_sorting_cap: wasteCap,
    mini_game_total_cap: totalCap,
    waste_sorting_reference_score: referenceScore,
    rounding_step: step,
    gear_days: days,
  } = config;

  const constants = [wordleCap, wasteCap, totalCap, referenceScore, step];
  if (
    constants.some((value) => !Number.isSafeInteger(value) || value <= 0) ||
    wordleCap > 10_000 ||
    wasteCap > 35_000 ||
    totalCap > 135_000 ||
    !Array.isArray(days) ||
    days.length === 0 ||
    new Set(days).size !== days.length ||
    days.some((day) => !(campGearDays as ReadonlyArray<number>).includes(day))
  ) {
    throw new RangeError("Invalid Gear scoring configuration");
  }

  function target(
    day: number,
    cap: number,
    numerator: bigint,
    denominator: bigint,
  ) {
    if (!days.includes(day) || denominator === BigInt(0)) return 0;
    const unit = BigInt(step);
    const divisor = denominator * unit;
    // Round the exact ratio to the nearest step, with half steps rounded up.
    const rounded =
      ((BigInt(2) * BigInt(cap) * numerator + divisor) /
        (BigInt(2) * divisor)) *
      unit;
    return rounded >= BigInt(cap) ? cap : Number(rounded);
  }

  return {
    wordleDaily(day: number, houseMembers: number, correctCampers: number) {
      return target(
        day,
        wordleCap,
        wholeNumber(correctCampers),
        wholeNumber(houseMembers),
      );
    },

    // The input contains the day's best score of each participating member.
    // Members with no result contribute zero through the full-house denominator.
    wasteSorting(
      day: number,
      houseMembers: number,
      bestScores: ReadonlyArray<number>,
    ) {
      const members = wholeNumber(houseMembers);
      if (houseMembers === 0) return 0;
      if (bestScores.length > houseMembers) {
        throw new RangeError(
          "Waste Sorting scores exceed the number of house members",
        );
      }
      const scoreSum = bestScores.reduce((sum, score) => {
        wholeNumber(score);
        return sum + BigInt(Math.min(score, referenceScore));
      }, BigInt(0));
      return target(day, wasteCap, scoreSum, members * BigInt(referenceScore));
    },
  };
}
