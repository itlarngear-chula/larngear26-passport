import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  adminCreateAdmin,
  adminListAdmins,
  adminUpdateAdminRole,
} from "@/lib/api/admin";
import { MOCK_ADMIN_SUPER } from "@/mocks/admin/fixtures";
import { resetMockAdminState } from "@/mocks/admin/mock";
import { AdminApiError } from "@/types/admin";
import {
  generateStrongAdminPassword,
  isValidAdminPassword,
  parseAndValidateAdminSeedCsv,
} from "../scripts/seed-admins";

function withEnv(
  vars: Record<string, string | undefined>,
  fn: () => Promise<void> | void,
) {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  const restore = () => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  const out = fn();
  if (out && typeof (out as Promise<void>).then === "function") {
    return (out as Promise<void>).finally(restore);
  }
  restore();
}

test("parseAndValidateAdminSeedCsv validates rows, defaults role to staff, and catches duplicates", () => {
  const validCsv = [
    "student_id,email,role,password",
    "6630000121,ice@larngear.org,super_admin,StrongPass1234!",
    "6630000221,beam@larngear.org,,",
  ].join("\n");

  const ok = parseAndValidateAdminSeedCsv(validCsv);
  assert.equal(ok.errors.length, 0);
  assert.equal(ok.rows.length, 2);
  assert.equal(ok.rows[0].role, "super_admin");
  assert.equal(ok.rows[1].role, "staff");
  assert.equal(ok.rows[1].password, null);

  const badCsv = [
    "student_id,email,role,password",
    "not-digits,a@larngear.org,staff,StrongPass1234!",
    "6630000321,bad-email,staff,StrongPass1234!",
    "6630000421,c@larngear.org,owner,StrongPass1234!",
    "6630000521,d@larngear.org,staff,short",
    "6630000621,e@larngear.org,staff,StrongPass1234!",
    "6630000621,f@larngear.org,staff,StrongPass1234!",
  ].join("\n");

  const bad = parseAndValidateAdminSeedCsv(badCsv);
  assert.equal(bad.rows.length, 1);
  assert.equal(bad.errors.length, 5);

  const generated = generateStrongAdminPassword();
  assert.equal(isValidAdminPassword(generated), true);
});

test("mock Admin users API enforces super_admin permission, duplicate checks, and self-demotion guard", async () => {
  await withEnv(
    { NODE_ENV: "test", NEXT_PUBLIC_ADMIN_MOCK: "staff" },
    async () => {
      resetMockAdminState();
      await assert.rejects(
        () => adminListAdmins(),
        (err: unknown) => err instanceof AdminApiError && err.status === 403,
      );
      await assert.rejects(
        () =>
          adminCreateAdmin({
            studentId: "6630000999",
            email: "new@larngear.org",
            password: "StrongPassword123!",
            role: "staff",
          }),
        (err: unknown) => err instanceof AdminApiError && err.status === 403,
      );
    },
  );

  await withEnv(
    { NODE_ENV: "test", NEXT_PUBLIC_ADMIN_MOCK: "super_admin" },
    async () => {
      resetMockAdminState();

      const before = await adminListAdmins();
      assert.equal(before.items.length, 2);

      const created = await adminCreateAdmin({
        studentId: "6630000999",
        email: "newstaff@larngear.org",
        password: "StrongPassword123!",
        role: "staff",
      });
      assert.equal(created.admin.studentId, "6630000999");
      assert.equal(created.admin.role, "staff");

      // Duplicate studentId rejected
      await assert.rejects(
        () =>
          adminCreateAdmin({
            studentId: "6630000999",
            email: "other@larngear.org",
            password: "StrongPassword123!",
            role: "staff",
          }),
        (err: unknown) =>
          err instanceof AdminApiError &&
          err.status === 409 &&
          err.code === "CONFLICT",
      );

      // Promote to super_admin
      const promoted = await adminUpdateAdminRole(created.admin.id, {
        role: "super_admin",
      });
      assert.equal(promoted.admin.role, "super_admin");

      // Self-demotion blocked
      await assert.rejects(
        () =>
          adminUpdateAdminRole(MOCK_ADMIN_SUPER.id, {
            role: "staff",
          }),
        (err: unknown) =>
          err instanceof AdminApiError &&
          err.status === 400 &&
          err.code === "VALIDATION_ERROR",
      );
    },
  );
});

test("AdminUsersClient uses CSS theme tokens with zero raw hex values", () => {
  const hexPattern = /#[0-9a-fA-F]{3,8}\b/;
  const filePath = join(
    process.cwd(),
    "src",
    "components",
    "admin",
    "admins",
    "AdminUsersClient.tsx",
  );
  const content = readFileSync(filePath, "utf8");
  const match = hexPattern.exec(content);
  assert.equal(
    match,
    null,
    `Found raw hex color "${match?.[0]}" in ${filePath}; use var(--admin-*) tokens instead.`,
  );
});
