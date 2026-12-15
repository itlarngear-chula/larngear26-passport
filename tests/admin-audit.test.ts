import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";

import { NextRequest } from "next/server";

const adminId = "34034794-e8dc-4a76-b406-d80f0260a86d";
const camperId = "9050719c-9aba-4624-a205-ce0f9a71cc13";
const firstId = "7acaa27f-89c4-4f45-812e-6ea03c6cf672";
const secondId = "6acaa27f-89c4-4f45-812e-6ea03c6cf672";
const createdAt = "2026-12-15T02:30:00.123456+00:00";
const filters: Array<string> = [];
let auditReads = 0;
let inserted: unknown;
let role: "staff" | "super_admin" | "camper" = "super_admin";

function auditRow(id: string) {
  return {
    id,
    admin_id: adminId,
    action: "campers.deactivate",
    entity_type: "camper",
    entity_id: camperId,
    meta: { before: { active: true }, after: { active: false } },
    created_at: createdAt,
  };
}

mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      from: (table: string) => {
        if (table === "camper_login_sessions") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    expires_at: new Date(Date.now() + 60_000).toISOString(),
                    admin: role === "camper" ? null : { id: adminId, role },
                    camper: role === "camper" ? { id: camperId } : null,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }

        assert.equal(table, "admin_audit_log");
        let cursorFilter: string | undefined;
        const query = {
          select() {
            auditReads++;
            return query;
          },
          order() {
            return query;
          },
          limit() {
            return query;
          },
          eq(column: string, value: string) {
            filters.push(`${column}=${value}`);
            return query;
          },
          or(value: string) {
            cursorFilter = value;
            filters.push(value);
            return query;
          },
          then(resolve: (result: unknown) => void) {
            resolve({
              data: cursorFilter
                ? [auditRow(secondId)]
                : [auditRow(firstId), auditRow(secondId)],
              error: null,
            });
          },
          async insert(value: unknown) {
            inserted = value;
            return { error: null };
          },
        };
        return query;
      },
    }),
  },
});

process.env.SUPABASE_URL = "http://localhost:54321";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";

const { GET } = await import("../src/app/api/admin/audit/route.ts");
const { logAdminAction } = await import("../src/lib/admin/audit.ts");

function request(search = "", signedIn = true) {
  return new NextRequest(`http://localhost/api/admin/audit?${search}`, {
    headers: signedIn
      ? { cookie: `lg_passport_session=${"a".repeat(43)}` }
      : undefined,
  });
}

beforeEach(() => {
  filters.length = 0;
  auditReads = 0;
  inserted = undefined;
  role = "super_admin";
});

test("audit denies staff and campers without querying audit rows", async () => {
  for (const deniedRole of ["staff", "camper"] as const) {
    role = deniedRole;
    const response = await GET(request());
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), { error: { code: "FORBIDDEN" } });
  }
  assert.equal((await GET(request("", false))).status, 401);
  assert.equal(auditReads, 0);
});

test("audit validates filters and preserves the timestamp tie-break in its cursor", async () => {
  const invalid = await GET(request("cursor=bad"));
  assert.equal(invalid.status, 400);
  assert.equal(auditReads, 0);

  const response = await GET(request(`limit=1&adminId=${adminId}`));
  assert.equal(response.headers.get("cache-control"), "no-store");
  const page = await response.json();
  assert.equal(page.items[0].id, firstId);
  assert.equal(page.items[0].adminId, adminId);
  assert.equal(filters[0], `admin_id=${adminId}`);

  const next = await GET(
    request(`limit=1&adminId=${adminId}&cursor=${page.nextCursor}`),
  );
  const nextPage = await next.json();
  assert.equal(nextPage.items[0].id, secondId);
  assert.equal(nextPage.nextCursor, null);
  assert.equal(
    filters.at(-1),
    `created_at.lt.${createdAt},and(created_at.eq.${createdAt},id.lt.${firstId})`,
  );
});

test("audit writes safe changed values and drops private and malformed values", async () => {
  await logAdminAction(
    { id: adminId, role: "admin", adminRole: "super_admin" },
    {
      action: "campers.deactivate",
      entityId: camperId,
      before: { active: true, nickname: "Private Camper" },
      after: {
        active: false,
        houseId: "unexpected free text",
        password: "private",
      },
    },
  );
  assert.deepEqual(inserted, {
    admin_id: adminId,
    action: "campers.deactivate",
    entity_type: "camper",
    entity_id: camperId,
    meta: { before: { active: true }, after: { active: false } },
  });
});
