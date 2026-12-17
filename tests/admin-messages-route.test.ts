import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { NextRequest } from "next/server";

let sessionRow: Record<string, unknown> | null = null;
mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      from: (table: string) => {
        assert.equal(table, "camper_login_sessions");
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: sessionRow, error: null }),
            }),
          }),
        };
      },
    }),
  },
});

const { GET, POST } = await import("../src/app/api/admin/messages/route.ts");
process.env.SUPABASE_URL = "http://localhost:54321";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";

function request(origin = "http://localhost", method = "GET", signedIn = true) {
  const headers = new Headers({ origin });
  if (signedIn) headers.set("cookie", "lg_passport_session=" + "a".repeat(43));
  return new NextRequest("http://localhost/api/admin/messages", {
    method,
    headers,
  });
}

test("Admin message routes reject unauthenticated and Camper sessions", async () => {
  assert.equal((await GET(request(undefined, "GET", false))).status, 401);
  sessionRow = {
    expires_at: "2099-01-01T00:00:00Z",
    camper: { id: "camper", lg_id: "LG-1", house_id: null },
    admin: null,
  };
  assert.equal((await GET(request())).status, 403);
});

test("Admin announcement creation rejects cross-origin requests", async () => {
  sessionRow = {
    expires_at: "2099-01-01T00:00:00Z",
    camper: null,
    admin: { id: "admin", role: "admin" },
  };
  assert.equal(
    (await POST(request("https://other.example", "POST"))).status,
    403,
  );
});
