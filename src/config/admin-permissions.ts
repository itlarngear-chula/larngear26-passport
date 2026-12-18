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
  "badges.read",
  "wordle.manage",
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
  "badges.write",
  "badges.regenerate",
  "audit.read",
  "admins.manage",
] as const;

export type AdminPermission = (typeof superAdminPermissions)[number];

export const ADMIN_PERMISSIONS: Readonly<
  Record<AdminRole, ReadonlyArray<AdminPermission>>
> = {
  staff: staffPermissions,
  super_admin: superAdminPermissions,
};
