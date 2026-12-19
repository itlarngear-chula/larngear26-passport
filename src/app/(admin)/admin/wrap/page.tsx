"use client";

import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { AdminWrapPanel } from "@/components/wrap/admin/AdminWrapPanel";
import { useNotify } from "@/hooks/useNotify";

export default function AdminWrapPage() {
  const { toNotifyCallback } = useNotify();

  return (
    <AdminPermissionGate permission="wrap.edit">
      <AdminWrapPanel onNotify={toNotifyCallback()} />
    </AdminPermissionGate>
  );
}
