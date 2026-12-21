import { after, type NextRequest, NextResponse } from "next/server";

import {
  AUTH_NO_STORE,
  authError,
  requireCamper,
  requireSameOrigin,
} from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import { recalculateGear } from "@/lib/gear/recalculate";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The database enforces 5,000 for new scores. Older saved results can still be retried.
const maxStoredScore = 30_000;

const submissionErrors = {
  ATTEMPT_NOT_FOUND: 404,
  ATTEMPT_IN_PROGRESS: 409,
  RESULT_CONFLICT: 409,
} as const;

type Submission =
  | { outcome: keyof typeof submissionErrors }
  | {
      outcome: "SAVED";
      result_id: string;
      final_score: number;
      submitted_at: string;
    };

export async function POST(request: NextRequest) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const attemptId = body?.attemptId;
  const finalScore = body?.finalScore;
  if (
    typeof attemptId !== "string" ||
    !uuidPattern.test(attemptId) ||
    !Number.isInteger(finalScore) ||
    finalScore < 0 ||
    finalScore > maxStoredScore
  ) {
    return authError("VALIDATION_ERROR", 400).response;
  }

  try {
    const { data: result, error } = await authDatabase()
      .rpc("submit_waste_sorting_result", {
        p_camper_id: auth.user.id,
        p_attempt_id: attemptId,
        p_final_score: finalScore,
      })
      .single<Submission>();

    if (
      error?.code === "23514" &&
      error.message.includes("waste_sorting_results_new_score_check")
    ) {
      return authError("VALIDATION_ERROR", 400).response;
    }
    if (error || !result) throw error ?? new Error("Missing submission result");
    if (result.outcome !== "SAVED") {
      return authError(result.outcome, submissionErrors[result.outcome])
        .response;
    }

    const houseId = auth.user.houseId;
    if (houseId) {
      // Gear is best-effort after the score response. A replay or the scheduled
      // reconciliation can catch up using the already committed result.
      after(async () => {
        try {
          await recalculateGear({ wasteSortingHouseId: houseId });
        } catch (gearError) {
          console.error(
            "Could not update Gear after Waste Sorting result",
            gearError,
          );
        }
      });
    }

    return NextResponse.json(
      {
        resultId: result.result_id,
        attemptId: attemptId.toLowerCase(),
        finalScore: result.final_score,
        submittedAt: result.submitted_at,
      },
      { headers: AUTH_NO_STORE },
    );
  } catch (error) {
    console.error("Could not submit Waste Sorting result", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
