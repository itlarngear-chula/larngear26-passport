"use client";

import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { AdminMessagePanel } from "@/components/messages/admin/AdminMessagePanel";
import { useNotify } from "@/hooks/useNotify";

export default function AdminMessagesPage() {
  const { toNotifyCallback } = useNotify();

  return (
    <AdminPermissionGate permission="messages.manage">
      <AdminMessagePanel onNotify={toNotifyCallback()} />
    </AdminPermissionGate>
  );
}
