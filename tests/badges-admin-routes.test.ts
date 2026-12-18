import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { NextRequest } from "next/server";

const adminId = "34034794-e8dc-4a76-b406-d80f0260a86d";
const camperId = "9050719c-9aba-4624-a205-ce0f9a71cc13";
const boothId = "30000000-0000-4000-8000-000000000001";
const houseId = "10000000-0000-4000-8000-000000000001";

let sessionRole: "staff" | "super_admin" | "camper" = "super_admin";
const auditWrites: Array<Record<string, unknown>> = [];

const mockBoothRow = {
  id: boothId,
  number: 1,
  name: "Old Booth Name",
  abbreviation: "CP&CEDT",
  badge_image: null as string | null,
  qr_token: "old-secret-qr-token-000001",
  manual_code: "CP2K7M9X",
  is_active: true,
  updated_at: "2026-12-18T10:00:00.000Z",
  updated_by: null as string | null,
};

process.env.SUPABASE_URL = "https://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";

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
                    admin:
                      sessionRole === "camper"
                        ? null
                        : { id: adminId, role: sessionRole },
                    camper:
                      sessionRole === "camper"
                        ? {
                            id: camperId,
                            lg_id: "LG-0001",
                            first_name: "Test",
                            last_name: "Camper",
                            nickname: "Test",
                            house_id: houseId,
                            deactivated_at: null,
                          }
                        : null,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }

        if (table === "admin_audit_log") {
          return {
            async insert(row: Record<string, unknown>) {
              auditWrites.push(row);
              return { error: null };
            },
          };
        }

        if (table === "houses") {
          return {
            select: async () => ({
              data: [{ id: houseId, name: "บาซิล", color: "#009440" }],
              error: null,
            }),
          };
        }

        if (table === "badge_scans") {
          return {
            select: (
              _cols: string,
              opts?: { count?: string; head?: boolean },
            ) => {
              if (opts?.head) {
                return {
                  eq: async () => ({ count: 5, error: null }),
                };
              }
              return {
                order: () => ({
                  range: async () => ({
                    data: [{ house_id: houseId, booth_id: boothId }],
                    error: null,
                  }),
                }),
              };
            },
          };
        }

        if (table === "badge_booths") {
          return {
            select: () => ({
              order: async () => ({ data: [{ ...mockBoothRow }], error: null }),
              eq: () => ({
                maybeSingle: async () => ({
                  data: { ...mockBoothRow },
                  error: null,
                }),
              }),
            }),
            update: (patch: Record<string, unknown>) => ({
              eq: () => {
                const updatedRow = {
                  ...mockBoothRow,
                  ...patch,
                  updated_at: "2026-12-18T12:00:00.000Z",
                };
                return {
                  select: () => ({
                    maybeSingle: async () => ({
                      data: updatedRow,
                      error: null,
                    }),
                  }),
                  eq: () => ({
                    select: () => ({
                      maybeSingle: async () => ({
                        data: updatedRow,
                        error: null,
                      }),
                    }),
                  }),
                };
              },
            }),
          };
        }

        throw new Error(`Unexpected table ${table}`);
      },
    }),
  },
});

const { GET: getBooths } = await import("@/app/api/admin/badges/booths/route");
const { GET: getSummary } =
  await import("@/app/api/admin/badges/summary/route");
const { PUT: putBooth } =
  await import("@/app/api/admin/badges/booths/[id]/route");
const { POST: postQr } =
  await import("@/app/api/admin/badges/booths/[id]/qr/route");

function makeAuthedRequest(
  path: string,
  init: { method?: string; body?: string } = {},
) {
  const headers: Record<string, string> = {
    cookie: `lg_passport_session=${"a".repeat(43)}`,
    origin: "https://passport.test",
  };
  if (init.body) {
    headers["content-type"] = "application/json";
  }
  return new NextRequest(`https://passport.test${path}`, {
    method: init.method ?? "GET",
    headers,
    ...(init.body ? { body: init.body } : {}),
  });
}

beforeEach(() => {
  sessionRole = "super_admin";
  auditWrites.length = 0;
});

test("Camper sessions get 403 on all Admin badge routes", async () => {
  sessionRole = "camper";

  assert.equal(
    (await getBooths(makeAuthedRequest("/api/admin/badges/booths"))).status,
    403,
  );
  assert.equal(
    (await getSummary(makeAuthedRequest("/api/admin/badges/summary"))).status,
    403,
  );
  assert.equal(
    (
      await putBooth(
        makeAuthedRequest(`/api/admin/badges/booths/${boothId}`, {
          method: "PUT",
          body: JSON.stringify({ name: "Hacked" }),
        }),
        { params: Promise.resolve({ id: boothId }) },
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await postQr(
        makeAuthedRequest(`/api/admin/badges/booths/${boothId}/qr`, {
          method: "POST",
        }),
        { params: Promise.resolve({ id: boothId }) },
      )
    ).status,
    403,
  );
});

test("Staff can read booths and summary but receives 403 on PUT and QR regeneration", async () => {
  sessionRole = "staff";

  const listRes = await getBooths(
    makeAuthedRequest("/api/admin/badges/booths"),
  );
  assert.equal(listRes.status, 200);

  const summaryRes = await getSummary(
    makeAuthedRequest("/api/admin/badges/summary"),
  );
  assert.equal(summaryRes.status, 200);

  const putRes = await putBooth(
    makeAuthedRequest(`/api/admin/badges/booths/${boothId}`, {
      method: "PUT",
      body: JSON.stringify({ isActive: false }),
    }),
    { params: Promise.resolve({ id: boothId }) },
  );
  assert.equal(putRes.status, 403);

  const qrRes = await postQr(
    makeAuthedRequest(`/api/admin/badges/booths/${boothId}/qr`, {
      method: "POST",
    }),
    { params: Promise.resolve({ id: boothId }) },
  );
  assert.equal(qrRes.status, 403);
  assert.equal(auditWrites.length, 0);
});

test("Super Admin receives 400 on invalid UUID and writes safe audit logs on update and regenerate", async () => {
  sessionRole = "super_admin";

  // Same-origin invalid UUID reaches the route UUID check -> 400 VALIDATION_ERROR
  const badUuidPut = await putBooth(
    makeAuthedRequest("/api/admin/badges/booths/not-a-uuid", {
      method: "PUT",
      body: JSON.stringify({ name: "Valid" }),
    }),
    { params: Promise.resolve({ id: "not-a-uuid" }) },
  );
  assert.equal(badUuidPut.status, 400);

  const badUuidQr = await postQr(
    makeAuthedRequest("/api/admin/badges/booths/not-a-uuid/qr", {
      method: "POST",
    }),
    { params: Promise.resolve({ id: "not-a-uuid" }) },
  );
  assert.equal(badUuidQr.status, 400);

  // PUT writes before/after to admin_audit_log
  const putOk = await putBooth(
    makeAuthedRequest(`/api/admin/badges/booths/${boothId}`, {
      method: "PUT",
      body: JSON.stringify({ name: "Updated Booth Name", isActive: false }),
    }),
    { params: Promise.resolve({ id: boothId }) },
  );
  assert.equal(putOk.status, 200);
  assert.equal(auditWrites.length, 1);
  assert.equal(auditWrites[0].action, "badges.update");
  assert.equal(auditWrites[0].entity_type, "badge_booth");
  assert.equal(auditWrites[0].entity_id, boothId);
  assert.deepEqual(auditWrites[0].meta, {
    before: { name: "Old Booth Name", isActive: true },
    after: { name: "Updated Booth Name", isActive: false },
  });

  // POST .../qr writes regenerated event to admin_audit_log with zero secret codes
  const qrOk = await postQr(
    makeAuthedRequest(`/api/admin/badges/booths/${boothId}/qr`, {
      method: "POST",
    }),
    { params: Promise.resolve({ id: boothId }) },
  );
  assert.equal(qrOk.status, 200);
  assert.equal(auditWrites.length, 2);
  assert.equal(auditWrites[1].action, "badges.regenerate_qr");
  assert.equal(auditWrites[1].entity_type, "badge_booth");
  assert.deepEqual(auditWrites[1].meta, {
    before: {},
    after: { regenerated: true },
  });
});
