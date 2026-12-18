import { CamperApiError } from "@/lib/admin/campers";
import { authDatabase } from "@/lib/auth/session";
import {
  campGearDays,
  createGearFormulas,
  type GearFormulaConfig,
} from "./formulas";
import { dbError } from "./service";

type HouseDay = { house_id: string; day: number };
type Inputs = {
  config: GearFormulaConfig | null;
  houses: Array<{ house_id: string; members: number; revision: number }>;
  waste_sorting: Array<HouseDay & { best_score: number }> | null;
  wordle: Array<HouseDay & { correct_campers: number }> | null;
};

function houseDays(
  house: Inputs["houses"][number],
  formulas: ReturnType<typeof createGearFormulas>,
  wordle: Inputs["wordle"],
  waste: Inputs["waste_sorting"],
) {
  return campGearDays.map((day) => {
    const correct =
      wordle?.find((row) => row.house_id === house.house_id && row.day === day)
        ?.correct_campers ?? 0;
    const scores =
      waste
        ?.filter((row) => row.house_id === house.house_id && row.day === day)
        .map((row) => row.best_score) ?? [];
    return {
      ref: "day-" + day,
      correct,
      rawScore: scores.reduce((sum, score) => sum + score, 0),
      wordle: formulas.wordleDaily(day, house.members, correct),
      waste: formulas.wasteSorting(day, house.members, scores),
    };
  });
}

export async function readGameGearSummary() {
  const db = authDatabase();
  const [inputs, totals] = await Promise.all([
    db.rpc("gear_game_inputs"),
    db.rpc("gear_game_totals"),
  ]);
  dbError(inputs.error);
  dbError(totals.error);
  const {
    config,
    houses,
    wordle,
    waste_sorting: waste,
  } = inputs.data as Inputs;
  if (!config) throw new Error("Missing Gear scoring configuration");
  const formulas = createGearFormulas(config);
  const credits = (totals.data ?? []) as Array<{
    house_id: string;
    source: string;
    total: number;
    updated_at: string;
  }>;
  const latestCredit = credits.reduce<number | null>(
    (latest, row) => Math.max(latest ?? 0, Date.parse(row.updated_at)),
    null,
  );
  return {
    updatedAt:
      latestCredit === null ? null : new Date(latestCredit).toISOString(),
    items: houses.map((house) => {
      const days = houseDays(house, formulas, wordle, waste);
      const posted = (source: string) =>
        credits.find(
          (row) => row.house_id === house.house_id && row.source === source,
        )?.total ?? 0;
      return {
        houseId: house.house_id,
        wordle: {
          posted: posted("wordle_daily"),
          calculated:
            wordle === null
              ? null
              : days.reduce((total, day) => total + day.wordle, 0),
          dailyCorrect: wordle === null ? null : days.map((day) => day.correct),
        },
        wasteSorting: {
          posted: posted("waste_sorting"),
          calculated:
            waste === null
              ? null
              : days.reduce((total, day) => total + day.waste, 0),
          rawScore:
            waste === null
              ? null
              : days.reduce((total, day) => total + day.rawScore, 0),
        },
      };
    }),
  };
}

export async function recalculateGear(options?: {
  wasteSortingHouseId: string;
}) {
  const db = authDatabase();
  let changed = 0;
  // Reload a stale snapshot instead of overwriting a competing calculation.
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await db.rpc("gear_game_inputs");
    dbError(response.error);
    const {
      config,
      houses,
      wordle,
      waste_sorting: waste,
    } = response.data as Inputs;
    if (!config) throw new Error("Missing Gear scoring configuration");
    const formulas = createGearFormulas(config);
    let stale = false;
    const targetHouses = options
      ? houses.filter((house) => house.house_id === options.wasteSortingHouseId)
      : houses;
    const wordleInput = options ? null : wordle;
    for (const house of targetHouses) {
      const targets = [];
      for (const day of houseDays(house, formulas, wordleInput, waste)) {
        if (wordleInput !== null) {
          targets.push({
            source: "wordle_daily",
            ref: day.ref,
            target: day.wordle,
          });
        }
        if (waste !== null) {
          targets.push({
            source: "waste_sorting",
            ref: day.ref,
            target: day.waste,
          });
        }
      }
      if (targets.length === 0) continue;
      const result = await db.rpc("apply_gear_game_targets", {
        p_house: house.house_id,
        p_revision: house.revision,
        p_config: config,
        p_targets: targets,
      });
      if (result.error?.message === "STALE_GEAR_INPUT") {
        stale = true;
        break;
      }
      if (
        result.error?.message === "GEAR_RECALCULATION_BALANCE" ||
        result.error?.message === "GEAR_LEGACY_CREDITS"
      ) {
        throw new CamperApiError(409, result.error.message);
      }
      dbError(result.error);
      changed += (result.data as { changed: number }).changed;
    }
    if (!stale)
      return {
        changed,
        houses: targetHouses.length,
        sources: { wordle: wordleInput !== null, wasteSorting: waste !== null },
      };
  }
  throw new CamperApiError(409, "STALE_GEAR_INPUT");
}
