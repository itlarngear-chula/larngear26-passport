import type { NextRequest } from "next/server";
import { authError, requireCamper } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import { wordleJson } from "@/lib/wordle/http";
import { createSupabaseWordleRepository } from "@/lib/wordle/repository";
import { getWordleStatus } from "@/lib/wordle/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  try {
    const status = await getWordleStatus(
      createSupabaseWordleRepository(authDatabase()),
      { camperId: auth.user.id, houseId: auth.user.houseId },
      new Date(),
    );
    return wordleJson(status);
  } catch (error) {
    console.error("Could not read Wordle status", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
