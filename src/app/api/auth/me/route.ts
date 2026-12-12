import { type NextRequest, NextResponse } from "next/server";
import { AUTH_NO_STORE, requireAuth } from "@/lib/auth/guards";

import type { SessionResponse } from "@/lib/auth/types";

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  return auth.ok
    ? NextResponse.json({ user: auth.user } satisfies SessionResponse, {
        headers: AUTH_NO_STORE,
      })
    : auth.response;
}
