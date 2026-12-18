"use client";

import { useState } from "react";
import {
  AdminBadgePanel,
  type AdminBadgeNotification,
} from "@/components/badges/admin/AdminBadgePanel";

export function DevAdminBadgesClient() {
  const [notice, setNotice] = useState<AdminBadgeNotification | null>(null);

  return (
    <main className="min-h-dvh bg-[#081738] p-6 text-[#feffed] print:bg-white print:p-0">
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <h1 className="text-lg font-bold">
            Dev Preview: AdminBadgePanel (IT-225)
          </h1>
          {notice && (
            <div
              role="status"
              className={`rounded-xl px-4 py-2 text-sm font-medium ${
                notice.type === "success"
                  ? "bg-emerald-500/20 text-emerald-200"
                  : "bg-rose-500/20 text-rose-200"
              }`}
            >
              {notice.message}
            </div>
          )}
        </div>

        <AdminBadgePanel onNotify={setNotice} />
      </div>
    </main>
  );
}
