import { test } from "node:test";
import assert from "node:assert/strict";
import { departmentBadge } from "@/components/profile/department-badge";
import { DEPARTMENTS } from "@/config/departments";

test("departmentBadge shortens every department in the list", () => {
  for (const name of DEPARTMENTS) {
    const badge = departmentBadge(name);
    assert.ok(badge.length > 0 && badge.length <= 16, name);
    assert.ok(name.includes(badge), name);
  }
  assert.equal(departmentBadge("วิศวกรรมคอมพิวเตอร์ (CP&CEDT)"), "CP&CEDT");
  assert.equal(departmentBadge("ICE (ISE)"), "ICE");
  assert.equal(departmentBadge("กำลังค้นหาตัวเอง"), "กำลังค้นหาตัวเอง");
});

test("departmentBadge handles no department and names not in the list", () => {
  assert.equal(departmentBadge(null), "ยังไม่ทราบ");
  assert.equal(departmentBadge("ภาคอื่น"), "ภาคอื่น");
});
