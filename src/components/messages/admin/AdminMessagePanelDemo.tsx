"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { adminMessagesMock } from "@/mocks/messages/admin-mock";
import { cn } from "@/lib/cn";
import { AdminMessagePanel } from "./AdminMessagePanel";
import type { AdminNotice } from "./admin-message-format";

const WIDTHS = {
  mobile: "max-w-[390px]",
  tablet: "max-w-[768px]",
  dashboard: "max-w-none",
} as const;

type Width = keyof typeof WIDTHS;

type LoggedNotice = AdminNotice & { at: string };

/**
 * Dev-only harness for AdminMessagePanel: tries it at several widths, as the
 * dashboard might mount it, and logs what it passes to onNotify.
 */
export function AdminMessagePanelDemo() {
  const { user, status } = useAuth();
  const [width, setWidth] = useState<Width>("dashboard");
  const [notices, setNotices] = useState<Array<LoggedNotice>>([]);

  function handleNotify(notice: AdminNotice) {
    const at = new Date().toLocaleTimeString("th-TH");
    setNotices((prev) => [{ ...notice, at }, ...prev].slice(0, 10));
  }

  return (
    <main className="from-background-900 to-background-600 min-h-dvh bg-linear-to-b px-4 py-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-4">
        <header className="text-plain-cream flex flex-col gap-2">
          <h1 className="text-th-h1">AdminMessagePanel demo</h1>
          <p className="text-body text-plain-cream/80">
            Session: {status === "loading" ? "…" : (user?.role ?? "signed out")}
            {" · "}API:{" "}
            {adminMessagesMock ? "mock" : "real /api/admin/messages"}
          </p>
          <p className="text-body-sm text-plain-cream/60">
            Mock: NEXT_PUBLIC_AUTH_MOCK=admin, and optionally
            NEXT_PUBLIC_ADMIN_MESSAGES_MOCK=normal | empty | write-error | error
            | forbidden. Real API: sign in as an admin first.
          </p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(WIDTHS) as Array<Width>).map((key) => (
              <Button
                key={key}
                size="sm"
                variant={key === width ? "lavender" : "navy"}
                onClick={() => setWidth(key)}
              >
                {key}
              </Button>
            ))}
          </div>
        </header>

        <div className="grid items-start gap-4 lg:grid-cols-[1fr_260px]">
          {/* Stands in for a dashboard column. */}
          <div className={cn("w-full", WIDTHS[width])}>
            <AdminMessagePanel onNotify={handleNotify} />
          </div>

          <aside className="bg-background-800 text-plain-cream rounded-2xl p-4">
            <h2 className="text-th-h4">onNotify log</h2>
            {notices.length === 0 ? (
              <p className="text-body-sm text-plain-cream/60 mt-2">
                Edit, delete or post to see notices here.
              </p>
            ) : (
              <ol className="mt-2 flex flex-col gap-2">
                {notices.map((notice, i) => (
                  <li key={i} className="text-body-sm">
                    <span
                      className={cn(
                        "font-semibold",
                        notice.type === "success"
                          ? "text-status-success"
                          : "text-status-error",
                      )}
                    >
                      {notice.type}
                    </span>{" "}
                    <span className="text-plain-cream/60">{notice.at}</span>
                    <br />
                    {notice.message}
                  </li>
                ))}
              </ol>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
