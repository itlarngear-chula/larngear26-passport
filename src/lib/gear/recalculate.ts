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

export async function recalculateGear() {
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
    for (const house of houses) {
      const targets = [];
      for (const day of campGearDays) {
        const ref = "day-" + day;
        if (wordle !== null) {
          const row = wordle.find(
            (row) => row.house_id === house.house_id && row.day === day,
          );
          targets.push({
            source: "wordle_daily",
            ref,
            target: formulas.wordleDaily(
              day,
              house.members,
              row?.correct_campers ?? 0,
            ),
          });
        }
        if (waste !== null) {
          const scores = waste
            .filter((row) => row.house_id === house.house_id && row.day === day)
            .map((row) => row.best_score);
          targets.push({
            source: "waste_sorting",
            ref,
            target: formulas.wasteSorting(day, house.members, scores),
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
        houses: houses.length,
        sources: { wordle: wordle !== null, wasteSorting: waste !== null },
      };
  }
  throw new CamperApiError(409, "STALE_GEAR_INPUT");
}
