"use client";

import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { AdminFaqPanel } from "@/components/faq/admin/AdminFaqPanel";
import { useNotify } from "@/hooks/useNotify";

export default function AdminFaqPage() {
  const { toNotifyCallback } = useNotify();

  return (
    <AdminPermissionGate permission="faq.manage">
      <AdminFaqPanel onNotify={toNotifyCallback()} />
    </AdminPermissionGate>
  );
}
