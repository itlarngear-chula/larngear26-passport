import { type NextRequest, NextResponse } from "next/server";
import { parsePostMessage } from "@/config/message-rules";
import {
  AUTH_NO_STORE,
  authError,
  requireCamper,
  requireSameOrigin,
} from "@/lib/auth/guards";
import { readLoginBody } from "@/lib/auth/login-request";
import { authDatabase } from "@/lib/auth/session";
import { createTreePost, getTree, hasTreePostToday } from "@/lib/messages/tree";

export const runtime = "nodejs";

function validationError(details?: Record<string, string>) {
  return NextResponse.json(
    { error: { code: "VALIDATION_ERROR", ...(details ? { details } : {}) } },
    { status: 400, headers: AUTH_NO_STORE },
  );
}

export async function GET(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;
  try {
    const database = authDatabase();
    const [messages, hasPostedToday] = await Promise.all([
      getTree(database, auth.user.id),
      hasTreePostToday(database, auth.user.id),
    ]);
    return NextResponse.json(
      { messages, hasPostedToday },
      { headers: AUTH_NO_STORE },
    );
  } catch {
    console.error("Christmas tree read failed");
    return authError("INTERNAL_ERROR", 500).response;
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  try {
    const database = authDatabase();
    if (await hasTreePostToday(database, auth.user.id))
      return authError("RATE_LIMITED", 429).response;

    if (
      request.headers
        .get("content-type")
        ?.split(";")[0]
        .trim()
        .toLowerCase() !== "application/json"
    )
      return validationError();

    const { oversized, body } = await readLoginBody(request);
    if (oversized) return validationError();
    const input = parsePostMessage(body);
    if (!input.ok) return validationError(input.details);

    const message = await createTreePost(database, auth.user.id, input.value);
    if (!message) return authError("RATE_LIMITED", 429).response;
    return NextResponse.json(
      { message },
      { status: 201, headers: AUTH_NO_STORE },
    );
  } catch {
    console.error("Christmas tree post failed");
    return authError("INTERNAL_ERROR", 500).response;
  }
}
