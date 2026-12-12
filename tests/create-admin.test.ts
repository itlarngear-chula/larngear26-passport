import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
let existing = false;
let insertFailure = false;
let verifyFailure = false;
let linked = false;
let rollbackFailure = false;
let created = 0;
let deleted = 0;
mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      from: () => ({
        select: () => ({
          eq: (key: string) => ({
            maybeSingle: async () =>
              key === "student_id"
                ? { data: existing ? { id: "existing" } : null, error: null }
                : {
                    data: linked ? { id: "linked" } : null,
                    error: verifyFailure ? new Error("stub failure") : null,
                  },
          }),
        }),
        insert: async () => ({
          error: insertFailure ? new Error("stub failure") : null,
        }),
      }),
      auth: {
        admin: {
          createUser: async () => {
            created++;
            return { data: { user: { id: "new-auth-user" } }, error: null };
          },
          deleteUser: async (id: string) => {
            assert.equal(id, "new-auth-user");
            deleted++;
            return {
              error: rollbackFailure ? new Error("stub failure") : null,
            };
          },
        },
      },
    }),
  },
});
const { main } = await import("../scripts/create-admin.ts");
beforeEach(() => {
  process.argv = [
    "node",
    "scripts/create-admin.ts",
    "00123",
    "operator@example.test",
  ];
  process.env.SUPABASE_URL = "http://localhost:54321";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";
  process.env.LG_ADMIN_PASSWORD = "test-only-password";
  existing = false;
  insertFailure = false;
  verifyFailure = false;
  linked = false;
  rollbackFailure = false;
  created = 0;
  deleted = 0;
});
test("provisioning succeeds and duplicate ID never creates an Auth user", async () => {
  await main();
  assert.equal(created, 1);
  existing = true;
  await assert.rejects(main(), /already registered/);
  assert.equal(created, 1);
  assert.equal(deleted, 0);
});
test("failed insert removes only the unlinked new Auth user", async () => {
  insertFailure = true;
  await assert.rejects(main(), /was removed/);
  assert.equal(deleted, 1);
});
test("ambiguous successful insert is preserved", async () => {
  insertFailure = true;
  linked = true;
  await main();
  assert.equal(deleted, 0);
});
test("uncertain linkage never deletes Auth user", async () => {
  insertFailure = true;
  verifyFailure = true;
  await assert.rejects(main(), /Inspect Auth user/);
  assert.equal(deleted, 0);
});
test("rollback failure reports the orphan for operator recovery", async () => {
  insertFailure = true;
  rollbackFailure = true;
  await assert.rejects(main(), /Remove unlinked Auth user/);
  assert.equal(deleted, 1);
});
test("weak or oversized passwords and invalid roles fail before writes", async () => {
  for (const password of ["short", "ก".repeat(25)]) {
    process.env.LG_ADMIN_PASSWORD = password;
    await assert.rejects(main());
  }
  process.env.LG_ADMIN_PASSWORD = "test-only-password";
  process.argv.push("camper");
  await assert.rejects(main());
  assert.equal(created, 0);
});
test("fallback provisioning does not register an Admin row", async () => {
  process.argv = [
    "node",
    "scripts/create-admin.ts",
    "--create-login-fallback",
    "fallback@example.test",
  ];
  await main();
  assert.equal(created, 1);
  assert.equal(deleted, 0);
});
