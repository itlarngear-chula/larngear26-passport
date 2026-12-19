import type { AdminRole } from "@/lib/auth/types";

const staffPermissions = [
  "dashboard.read",
  "campers.read",
  "campers.write",
  "campers.import.preview",
  "houses.read",
  "gear.read",
  "messages.manage",
  "letters.moderate",
  "faq.manage",
  "wrap.edit",
] as const;

const superAdminPermissions = [
  ...staffPermissions,
  "houses.write",
  "gear.write",
  "gear.recalculate",
  "campers.deactivate",
  "campers.reassign",
  "campers.onboarding.reset",
  "campers.import",
  "letters.settings",
  "wrap.publish",
  "audit.read",
] as const;

export type AdminPermission = (typeof superAdminPermissions)[number];

export const ADMIN_PERMISSIONS: Readonly<
  Record<AdminRole, ReadonlyArray<AdminPermission>>
> = {
  staff: staffPermissions,
  super_admin: superAdminPermissions,
};
