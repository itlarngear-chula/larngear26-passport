import type { NextRequest } from "next/server";
import { getAdminWordleSummary } from "@/lib/wordle/admin";
import { withAdminWordle, wordleJson } from "@/lib/wordle/http";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  return withAdminWordle(request, "read summary", async ({ repo }) =>
    wordleJson(await getAdminWordleSummary(repo, new Date())),
  );
}
