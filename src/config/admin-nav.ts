import {
  ADMIN_PERMISSIONS,
  type AdminPermission,
} from "@/config/admin-permissions";
import type { AdminRole } from "@/lib/auth/types";

export type AdminNavIconKey =
  | "dashboard"
  | "campers"
  | "houses"
  | "badges"
  | "gear"
  | "messages"
  | "wrap"
  | "letters"
  | "faq"
  | "wordle"
  | "audit"
  | "admins";

export type AdminNavGroupKey = "overview" | "camp" | "content" | "system";

export interface AdminNavItem {
  id: string;
  label: string;
  href: string;
  icon: AdminNavIconKey;
  group: AdminNavGroupKey;
  permission: AdminPermission;
  /** Exact match only (used for `/admin` overview so subroutes don't double-highlight). */
  exact?: boolean;
}

export interface AdminNavGroup {
  key: AdminNavGroupKey;
  label: string | null;
  items: ReadonlyArray<AdminNavItem>;
}

const GROUP_LABELS: Readonly<Record<AdminNavGroupKey, string | null>> = {
  overview: null,
  camp: "ข้อมูลค่าย",
  content: "เนื้อหา",
  system: "ระบบ",
};

const GROUP_ORDER: ReadonlyArray<AdminNavGroupKey> = [
  "overview",
  "camp",
  "content",
  "system",
];

/**
 * Central navigation registry for the Admin Dashboard.
 * Feature modules add entries here; visibility is derived from ADMIN_PERMISSIONS.
 */
export const ADMIN_NAV_ITEMS: ReadonlyArray<AdminNavItem> = [
  {
    id: "dashboard",
    label: "ภาพรวม",
    href: "/admin",
    icon: "dashboard",
    group: "overview",
    permission: "dashboard.read",
    exact: true,
  },
  {
    id: "campers",
    label: "ผู้เข้าค่าย",
    href: "/admin/campers",
    icon: "campers",
    group: "camp",
    permission: "campers.read",
  },
  {
    id: "houses",
    label: "บ้าน",
    href: "/admin/houses",
    icon: "houses",
    group: "camp",
    permission: "houses.read",
  },
  {
    id: "badges",
    label: "เหรียญตรา",
    href: "/admin/badges",
    icon: "badges",
    group: "camp",
    permission: "badges.read",
  },
  {
    id: "gear",
    label: "จัดการ Gear",
    href: "/admin/gear",
    icon: "gear",
    group: "camp",
    permission: "gear.read",
  },
  {
    id: "messages",
    label: "ข้อความ",
    href: "/admin/messages",
    icon: "messages",
    group: "content",
    permission: "messages.manage",
  },
  {
    id: "wrap",
    label: "LG Wrap",
    href: "/admin/wrap",
    icon: "wrap",
    group: "content",
    permission: "wrap.edit",
  },
  {
    id: "letters",
    label: "จดหมาย",
    href: "/admin/letters",
    icon: "letters",
    group: "content",
    permission: "letters.moderate",
  },
  {
    id: "faq",
    label: "FAQ",
    href: "/admin/faq",
    icon: "faq",
    group: "content",
    permission: "faq.manage",
  },
  {
    id: "wordle",
    label: "Wordle",
    href: "/admin/wordle",
    icon: "wordle",
    group: "content",
    permission: "wordle.manage",
  },
  {
    id: "admins",
    label: "ผู้ดูแลระบบ",
    href: "/admin/admins",
    icon: "admins",
    group: "system",
    permission: "admins.manage",
  },
  {
    id: "audit",
    label: "บันทึกการแก้ไข",
    href: "/admin/audit",
    icon: "audit",
    group: "system",
    permission: "audit.read",
  },
];

export function hasAdminRolePermission(
  adminRole: AdminRole | null | undefined,
  permission: AdminPermission,
): boolean {
  if (!adminRole) return false;
  return ADMIN_PERMISSIONS[adminRole].includes(permission);
}

/**
 * Returns grouped navigation items visible to `adminRole`, omitting empty groups.
 */
export function getVisibleAdminNavGroups(
  adminRole: AdminRole | null | undefined,
): Array<AdminNavGroup> {
  if (!adminRole) return [];
  const groups: Array<AdminNavGroup> = [];

  for (const key of GROUP_ORDER) {
    const items = ADMIN_NAV_ITEMS.filter(
      (item) =>
        item.group === key &&
        hasAdminRolePermission(adminRole, item.permission),
    );
    if (items.length > 0) {
      groups.push({
        key,
        label: GROUP_LABELS[key],
        items,
      });
    }
  }
  return groups;
}

function normalizePath(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  return pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

export function isAdminNavItemActive(
  item: AdminNavItem,
  pathname: string,
): boolean {
  const normalized = normalizePath(pathname);
  if (item.exact) return normalized === item.href;
  return normalized === item.href || normalized.startsWith(`${item.href}/`);
}

export function findAdminNavItemForPath(pathname: string): AdminNavItem | null {
  const normalized = normalizePath(pathname);
  // Check non-exact specific prefixes first so `/admin/campers` beats `/admin`
  const specific = ADMIN_NAV_ITEMS.find(
    (item) => !item.exact && isAdminNavItemActive(item, normalized),
  );
  if (specific) return specific;
  return (
    ADMIN_NAV_ITEMS.find(
      (item) => item.exact && isAdminNavItemActive(item, normalized),
    ) ?? null
  );
}

export interface AdminBreadcrumb {
  label: string;
  href?: string;
}

const SUBSEGMENT_LABELS: Readonly<Record<string, string>> = {
  import: "นำเข้า CSV",
  new: "สร้างใหม่",
  edit: "แก้ไข",
};

export function buildAdminBreadcrumbs(
  pathname: string,
): Array<AdminBreadcrumb> {
  const normalized = normalizePath(pathname);
  const matched = findAdminNavItemForPath(normalized);
  if (!matched) {
    return [{ label: "ภาพรวม", href: "/admin" }];
  }

  if (normalized === matched.href) {
    return [{ label: matched.label }];
  }

  const remainder = normalized
    .slice(matched.href.length)
    .split("/")
    .filter(Boolean);

  const crumbs: Array<AdminBreadcrumb> = [
    { label: matched.label, href: matched.href },
  ];

  remainder.forEach((segment, index) => {
    const isLast = index === remainder.length - 1;
    const mapped = SUBSEGMENT_LABELS[segment.toLowerCase()] ?? "รายละเอียด";
    crumbs.push(
      isLast
        ? { label: mapped }
        : {
            label: mapped,
            href: `${matched.href}/${remainder.slice(0, index + 1).join("/")}`,
          },
    );
  });

  return crumbs;
}
