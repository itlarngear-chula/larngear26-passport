import { type NextRequest, NextResponse } from "next/server";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { revokeSession, clearSessionCookie } from "@/lib/auth/session";

export async function POST(request: NextRequest) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;
  const response = new NextResponse(null, {
    status: 204,
    headers: AUTH_NO_STORE,
  });
  try {
    await revokeSession(request, response);
    return response;
  } catch (error) {
    console.error("Logout failed", error);
    const failure = authError("INTERNAL_ERROR", 500).response;
    clearSessionCookie(failure);
    return failure;
  }
}
