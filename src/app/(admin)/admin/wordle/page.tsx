"use client";

import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { AdminWordlePanel } from "@/components/wordle/admin/AdminWordlePanel";
import { useNotify } from "@/hooks/useNotify";

export default function AdminWordlePage() {
  const { toNotifyCallback } = useNotify();

  return (
    <AdminPermissionGate permission="wordle.manage">
      <AdminWordlePanel onNotify={toNotifyCallback()} />
    </AdminPermissionGate>
  );
}
