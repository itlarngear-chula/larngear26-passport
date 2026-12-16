"use client";

import { notFound } from "next/navigation";
import { useState } from "react";
import {
  AdminWrapPanel,
  type AdminWrapNotification,
} from "@/components/wrap/admin/AdminWrapPanel";

export default function AdminWrapDevPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const [notice, setNotice] = useState<AdminWrapNotification | null>(null);

  return (
    <main className="min-h-dvh bg-[#081738] p-6 text-[#FEFFED]">
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-th-h1 font-bold">
            AdminWrapPanel Dev Demo (IT-04-FE-05)
          </h1>
          <span className="text-caption rounded-full bg-white/10 px-3 py-1">
            Dev-only route
          </span>
        </div>

        {notice && (
          <div
            role="status"
            className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-sm ${
              notice.type === "success"
                ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
                : "border-rose-400/40 bg-rose-500/15 text-rose-100"
            }`}
          >
            <span>{notice.message}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="ml-4 opacity-75 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        )}

        <AdminWrapPanel onNotify={setNotice} />
      </div>
    </main>
  );
}
