"use client";

import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { AdminBadgePanel } from "@/components/badges/admin/AdminBadgePanel";
import { useNotify } from "@/hooks/useNotify";

export default function AdminBadgesPage() {
  const { toNotifyCallback } = useNotify();

  return (
    <AdminPermissionGate permission="badges.read">
      <AdminBadgePanel onNotify={toNotifyCallback()} />
    </AdminPermissionGate>
  );
}
