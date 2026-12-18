"use client";

import { useState } from "react";
import {
  AdminWordlePanel,
  type AdminWordleNotification,
} from "@/components/wordle/admin/AdminWordlePanel";

export function DevAdminWordleClient() {
  const [notice, setNotice] = useState<AdminWordleNotification | null>(null);

  return (
    <main className="bg-background-800 text-plain-cream min-h-dvh p-6">
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-lg font-bold">
            Dev Preview: AdminWordlePanel (IT-218)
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

        <AdminWordlePanel onNotify={setNotice} />
      </div>
    </main>
  );
}
