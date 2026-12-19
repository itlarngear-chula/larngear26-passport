import type { NextRequest } from "next/server";
import { listAdminWords } from "@/lib/wordle/admin";
import { withAdminWordle, wordleJson } from "@/lib/wordle/http";

export const runtime = "nodejs";

export function GET(request: NextRequest) {
  return withAdminWordle(request, "list words", async ({ repo }) =>
    wordleJson(await listAdminWords(repo)),
  );
}
