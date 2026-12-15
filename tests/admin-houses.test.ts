import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { NextRequest } from "next/server";

const id = "6f9139f0-4dc5-448b-871c-a52414fda71f";
let role: "staff" | "super_admin" = "staff";
let mutations = 0;
let reads = 0;
const summary = {
  campers: {
    total: 1,
    active: 1,
    deactivated: 0,
    onboardingCompleted: 1,
    unassigned: 0,
  },
  houses: [
    {
      id,
      name: "ทดสอบ",
      memberCount: 1,
      onboardingCompleted: 1,
      wrapStatus: "draft",
    },
  ],
  messagesLast24Hours: 1,
  lettersAwaitingReview: 0,
  publishedFaqCount: 0,
  sources: { messages: true, letters: false, wrap: true, faq: false },
  generatedAt: "2026-12-15T00:00:00.000Z",
};
mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      from: (table: string) => {
        if (table === "admin_dashboard_summary") {
          return {
            select: () => ({
              single: async () => {
                reads++;
                return { data: { summary }, error: null };
              },
            }),
          };
        }
        assert.equal(table, "camper_login_sessions");
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  expires_at: new Date(Date.now() + 60_000).toISOString(),
                  camper: null,
                  admin: { id, role },
                },
                error: null,
              }),
            }),
          }),
        };
      },
      rpc: async () => {
        mutations++;
        return { data: null, error: null };
      },
    }),
  },
});
process.env.SUPABASE_URL = "http://localhost:54321";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";

const { PATCH } = await import("../src/app/api/admin/houses/[id]/route.ts");
const { GET } = await import("../src/app/api/admin/dashboard/summary/route.ts");
const { parseHousePatch } = await import("../src/lib/admin/houses.ts");

test("house patch accepts the catalog and rejects read-only fields and external images", () => {
  assert.deepEqual(
    parseHousePatch({
      motto: " ทดสอบ ",
      imageReference: "/images/houses/house-8.png",
    }),
    {
      motto: "ทดสอบ",
      image_reference: "/images/houses/house-8.png",
    },
  );
  for (const body of [
    { name: "Other" },
    { color: "#ff0000" },
    { themeKey: "house-1" },
    { imageReference: "https://example.test/mascot.png" },
    { imageReference: "/images/houses/house-9.png" },
  ])
    assert.throws(() => parseHousePatch(body), { code: "VALIDATION_ERROR" });
});

test("staff cannot edit a house and cross-origin changes never reach the RPC", async () => {
  function patch(origin: string) {
    return PATCH(
      new NextRequest(`http://localhost/api/admin/houses/${id}`, {
        method: "PATCH",
        headers: { origin, cookie: `lg_passport_session=${"a".repeat(43)}` },
        body: JSON.stringify({ motto: "ทดสอบ" }),
      }),
      { params: Promise.resolve({ id }) },
    );
  }
  role = "staff";
  assert.equal((await patch("http://localhost")).status, 403);
  role = "super_admin";
  assert.equal((await patch("https://example.test")).status, 403);
  assert.equal(mutations, 0);
});

test("dashboard summary caches concurrent reads but still requires a session", async () => {
  const request = (signedIn: boolean) =>
    new NextRequest("http://localhost/api/admin/dashboard/summary", {
      headers: signedIn
        ? { cookie: `lg_passport_session=${"a".repeat(43)}` }
        : undefined,
    });
  const responses = await Promise.all([GET(request(true)), GET(request(true))]);
  for (const response of responses) {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), summary);
  }
  assert.equal(reads, 1);
  assert.equal((await GET(request(false))).status, 401);
});
