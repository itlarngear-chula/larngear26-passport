import type { NextRequest } from "next/server";
import { ADMIN_WORDLE_RULES, updateAdminWord } from "@/lib/wordle/admin";
import {
  readWordleBody,
  withAdminWordle,
  wordleErrorResponse,
  wordleJson,
} from "@/lib/wordle/http";

export const runtime = "nodejs";

type RouteParams = { params: Promise<{ id: string }> };

export function PUT(request: NextRequest, { params }: RouteParams) {
  return withAdminWordle(request, "update word", async ({ adminId, repo }) => {
    const read = await readWordleBody(request, ADMIN_WORDLE_RULES.bodyMaxBytes);
    if (!read.ok) return read.response;

    const result = await updateAdminWord(
      repo,
      adminId,
      (await params).id,
      read.body,
    );
    return result.ok ? wordleJson(result.body) : wordleErrorResponse(result);
  });
}
