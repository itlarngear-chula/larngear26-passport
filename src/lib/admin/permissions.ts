import type { NextRequest } from "next/server";

import {
  ADMIN_PERMISSIONS,
  type AdminPermission,
} from "@/config/admin-permissions";
import { authError, requireAdmin } from "@/lib/auth/guards";

export async function requireAdminPermission(
  request: NextRequest,
  permission: AdminPermission,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth;

  return ADMIN_PERMISSIONS[auth.user.adminRole]?.includes(permission)
    ? auth
    : authError("FORBIDDEN", 403);
}
