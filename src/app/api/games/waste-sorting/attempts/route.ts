import { type NextRequest, NextResponse } from "next/server";

import {
  AUTH_NO_STORE,
  authError,
  requireCamper,
  requireSameOrigin,
} from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";

/** Days after camp start when new rounds stop (Day 3 ends at 23:59 Bangkok). */
const PLAY_DAYS = 3;

/**
 * True once the Bangkok date reaches camp start + 3 days. Mirrors the
 * `enforce_waste_sorting_start_window` trigger, which refuses the start.
 */
export function isWasteSortingClosed(campStartDate: string, now = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
  }).format(now);
  const closesOn = new Date(`${campStartDate}T00:00:00Z`);
  closesOn.setUTCDate(closesOn.getUTCDate() + PLAY_DAYS);
  return today >= closesOn.toISOString().slice(0, 10);
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  try {
    const database = authDatabase();
    const [statusResult, configResult] = await Promise.all([
      database
        .rpc("get_waste_sorting_attempt_status", { p_camper_id: auth.user.id })
        .single<{ attempts_used: number; remaining_attempts: number }>(),
      database
        .from("gear_config")
        .select("camp_start_date")
        .eq("singleton", true)
        .single<{ camp_start_date: string }>(),
    ]);
    if (statusResult.error) throw statusResult.error;
    if (configResult.error) throw configResult.error;
    const status = statusResult.data;

    return NextResponse.json(
      {
        attemptsUsed: status.attempts_used,
        remainingAttempts: status.remaining_attempts,
        closed: isWasteSortingClosed(configResult.data.camp_start_date),
      },
      { headers: AUTH_NO_STORE },
    );
  } catch (error) {
    console.error("Could not read Waste Sorting attempts", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}

export async function POST(request: NextRequest) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const startRequestId = body?.startRequestId;
  if (typeof startRequestId !== "string" || !uuidPattern.test(startRequestId)) {
    return authError("VALIDATION_ERROR", 400).response;
  }

  try {
    const { data: attempt, error } = await authDatabase()
      .rpc("start_waste_sorting_attempt", {
        p_camper_id: auth.user.id,
        p_start_request_id: startRequestId,
      })
      .maybeSingle<{
        attempt_id: string;
        attempt_number: number | null;
        remaining_attempts: number;
        started_at: string;
        ends_at: string;
        remaining_ms: number;
      }>();

    if (error?.message === "WASTE_SORTING_CLOSED") {
      return authError("WASTE_SORTING_CLOSED", 409).response;
    }
    if (error) throw error;
    if (!attempt) {
      return authError("ATTEMPT_LIMIT_REACHED", 409).response;
    }

    return NextResponse.json(
      {
        attemptId: attempt.attempt_id,
        attemptNumber: attempt.attempt_number,
        remainingAttempts: attempt.remaining_attempts,
        startedAt: attempt.started_at,
        endsAt: attempt.ends_at,
        remainingMs: attempt.remaining_ms,
      },
      { headers: AUTH_NO_STORE },
    );
  } catch (error) {
    console.error("Could not start Waste Sorting attempt", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
