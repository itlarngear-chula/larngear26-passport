import type { NextRequest } from "next/server";
import { authError, requireCamper, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import {
  readWordleBody,
  wordleErrorResponse,
  wordleJson,
} from "@/lib/wordle/http";
import { createSupabaseWordleRepository } from "@/lib/wordle/repository";
import { parseBonusInput, submitWordleBonusGuess } from "@/lib/wordle/service";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  const read = await readWordleBody(request);
  if (!read.ok) return read.response;

  const input = parseBonusInput(read.body);
  if (!input.ok) return wordleErrorResponse(input);

  try {
    const result = await submitWordleBonusGuess(
      createSupabaseWordleRepository(authDatabase()),
      { camperId: auth.user.id, houseId: auth.user.houseId },
      input.value,
      new Date(),
    );
    return result.ok
      ? wordleJson(result.body, 201)
      : wordleErrorResponse(result);
  } catch (error) {
    console.error("Could not submit Wordle bonus guess", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
