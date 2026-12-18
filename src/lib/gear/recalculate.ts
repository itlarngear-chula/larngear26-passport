import { CamperApiError } from "@/lib/admin/campers";
import { authDatabase } from "@/lib/auth/session";
import { createGearFormulas, type GearFormulaConfig } from "./formulas";
import { dbError } from "./service";

type Inputs = {
  config: (GearFormulaConfig & { singleton: boolean }) | null;
  houses: Array<{
    house_id: string;
    members: number;
    revision: number;
    waste_best: Array<number>;
  }>;
  wordle: Array<{
    house_id: string;
    day: number;
    correct_campers: number;
    bonus_solvers: number;
  }> | null;
  badges: Array<{ house_id: string; scans: number }> | null;
};

export async function recalculateGear() {
  const db = authDatabase();
  let changed = 0;
  // A competing confirmation invalidates the snapshot. Reload rather than
  // overwriting its results with an earlier calculation.
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await db.rpc("gear_game_inputs");
    dbError(response.error);
    const { config, houses, wordle, badges } = response.data as Inputs;
    if (!config) throw new Error("Missing Gear scoring configuration");
    const formulas = createGearFormulas(config);
    let stale = false;
    for (const house of houses) {
      const wordleRows =
        wordle?.filter((row) => row.house_id === house.house_id) ?? [];
      const targets = [];
      if (wordle) {
        for (const day of [1, 2, 3, 4]) {
          targets.push({
            source: "wordle_daily",
            ref: "day-" + day,
            target: formulas.wordleDaily(
              house.members,
              wordleRows.find((row) => row.day === day)?.correct_campers ?? 0,
            ),
          });
        }
        targets.push({
          source: "wordle_bonus",
          ref: "camp",
          target: formulas.wordleBonus(
            house.members,
            Math.max(0, ...wordleRows.map((row) => row.bonus_solvers)),
          ),
        });
      }
      targets.push({
        source: "waste_sorting",
        ref: "camp",
        target: formulas.wasteSorting(
          house.members,
          house.waste_best.map((score) => [score]),
        ),
      });
      if (badges) {
        targets.push({
          source: "badge",
          ref: "camp",
          target: formulas.badgeFromUniqueCount(
            house.members,
            badges.find((row) => row.house_id === house.house_id)?.scans ?? 0,
          ),
        });
      }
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
      if (result.error?.message === "GEAR_RECALCULATION_BALANCE") {
        throw new CamperApiError(409, "GEAR_RECALCULATION_BALANCE");
      }
      dbError(result.error);
      changed += (result.data as { changed: number }).changed;
    }
    if (!stale)
      return {
        changed,
        houses: houses.length,
        sources: {
          wordle: wordle !== null,
          wasteSorting: true,
          badge: badges !== null,
        },
      };
  }
  throw new CamperApiError(409, "STALE_GEAR_INPUT");
}
