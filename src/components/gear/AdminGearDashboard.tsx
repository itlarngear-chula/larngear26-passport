"use client";

import { useNotify } from "@/hooks/useNotify";
import { AdminGearPanel } from "./AdminGearPanel";

export function AdminGearDashboard() {
  const { toNotifyCallback } = useNotify();
  const notify = toNotifyCallback();

  return (
    <AdminGearPanel
      onNotify={(notice) => {
        if (notice.type !== "loading") {
          notify({ type: notice.type, message: notice.message });
        }
      }}
    />
  );
}
