import { type NextRequest, NextResponse } from "next/server";

import {
  AUTH_NO_STORE,
  authError,
  requireCamper,
  requireSameOrigin,
} from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    finalScore < -2147483648 ||
    finalScore > 2147483647
  ) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR" } },
      { status: 400, headers: AUTH_NO_STORE },
    );
  }

  try {
    const { data: result, error } = await authDatabase()
      .rpc("submit_waste_sorting_result", {
        p_camper_id: auth.user.id,
        p_attempt_id: attemptId,
        p_final_score: finalScore,
      })
      .single<Submission>();

    if (error || !result) throw error ?? new Error("Missing submission result");
    if (result.outcome !== "SAVED") {
      return NextResponse.json(
        { error: { code: result.outcome } },
        { status: submissionErrors[result.outcome], headers: AUTH_NO_STORE },
      );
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
