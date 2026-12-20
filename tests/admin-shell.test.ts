import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
  ADMIN_NAV_ITEMS,
  buildAdminBreadcrumbs,
  findAdminNavItemForPath,
  getVisibleAdminNavGroups,
  hasAdminRolePermission,
  isAdminNavItemActive,
} from "@/config/admin-nav";
import { matchRouteGroup, ROUTE_GROUPS } from "@/config/routes";

test("getVisibleAdminNavGroups hides super_admin-only items and empty groups for staff", () => {
  const superGroups = getVisibleAdminNavGroups("super_admin");
  const superIds = superGroups.flatMap((g) => g.items.map((i) => i.id));
  assert.equal(superIds.length, ADMIN_NAV_ITEMS.length);
  assert.ok(superIds.includes("audit"));
  assert.ok(superIds.includes("gear"));
  assert.ok(superGroups.some((g) => g.key === "system"));

  const staffGroups = getVisibleAdminNavGroups("staff");
  const staffIds = staffGroups.flatMap((g) => g.items.map((i) => i.id));
  assert.equal(staffIds.includes("audit"), false);
  assert.equal(
    staffGroups.some((g) => g.key === "system"),
    false,
    "Empty system group should be omitted for staff",
  );
  assert.ok(staffIds.includes("dashboard"));
  assert.ok(staffIds.includes("campers"));
  assert.ok(staffIds.includes("houses"));
  assert.ok(staffIds.includes("gear"));

  assert.deepEqual(getVisibleAdminNavGroups(null), []);
  assert.equal(hasAdminRolePermission(null, "dashboard.read"), false);
  assert.equal(hasAdminRolePermission("staff", "audit.read"), false);
  assert.equal(hasAdminRolePermission("super_admin", "audit.read"), true);
});

test("findAdminNavItemForPath, isAdminNavItemActive, and buildAdminBreadcrumbs handle nested routes", () => {
  const dashboardItem = ADMIN_NAV_ITEMS.find((i) => i.id === "dashboard")!;
  const campersItem = ADMIN_NAV_ITEMS.find((i) => i.id === "campers")!;

  assert.equal(isAdminNavItemActive(dashboardItem, "/admin"), true);
  assert.equal(isAdminNavItemActive(dashboardItem, "/admin/campers"), false);
  assert.equal(isAdminNavItemActive(campersItem, "/admin/campers"), true);
  assert.equal(
    isAdminNavItemActive(campersItem, "/admin/campers/import"),
    true,
  );

  assert.equal(findAdminNavItemForPath("/admin")?.id, "dashboard");
  assert.equal(findAdminNavItemForPath("/admin/campers/import")?.id, "campers");
  assert.equal(findAdminNavItemForPath("/admin/audit/")?.id, "audit");
  assert.equal(findAdminNavItemForPath("/admin/gear")?.permission, "gear.read");
  assert.deepEqual(buildAdminBreadcrumbs("/admin/gear"), [
    { label: "จัดการ Gear" },
  ]);

  assert.deepEqual(buildAdminBreadcrumbs("/admin"), [{ label: "ภาพรวม" }]);
  assert.deepEqual(buildAdminBreadcrumbs("/admin/campers/import"), [
    { label: "ผู้เข้าค่าย", href: "/admin/campers" },
    { label: "นำเข้า CSV" },
  ]);
  assert.deepEqual(
    buildAdminBreadcrumbs("/admin/houses/10000000-0000-4000-8000-000000000004"),
    [
      { label: "บ้าน", href: "/admin/houses" },
      { label: "รายละเอียด" },
    ],
  );
});

test("ROUTE_GROUPS.admin protects all Admin sections while keeping /admin/login public", () => {
  assert.equal(matchRouteGroup("/admin/login"), "public");
  for (const route of ROUTE_GROUPS.admin) {
    assert.equal(matchRouteGroup(route), "admin");
  }
  assert.equal(matchRouteGroup("/admin/campers/import"), "admin");
  assert.equal(matchRouteGroup("/admin/audit"), "admin");
  assert.equal(matchRouteGroup("/admin/gear"), "admin");
});

test("AdminShell and AdminPermissionGate contain zero raw hex color values", () => {
  const hexPattern = /#[0-9a-fA-F]{3,8}\b/;
  const files = [
    join(process.cwd(), "src", "components", "admin", "shell", "AdminShell.tsx"),
    join(
      process.cwd(),
      "src",
      "components",
      "admin",
      "AdminPermissionGate.tsx",
    ),
  ];

  for (const filePath of files) {
    const content = readFileSync(filePath, "utf8");
    const match = hexPattern.exec(content);
    assert.equal(
      match,
      null,
      `Found raw hex color "${match?.[0]}" in ${filePath}; use var(--admin-*) tokens instead.`,
    );
  }
});
