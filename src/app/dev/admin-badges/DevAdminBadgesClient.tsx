"use client";

import { useState } from "react";
import {
  Award,
  BarChart2,
  Flag,
  HelpCircle,
  History,
  LayoutGrid,
  LogOut,
  Mail,
  MessageSquare,
  Users,
} from "lucide-react";
import {
  AdminBadgePanel,
  type AdminBadgeNotification,
} from "@/components/badges/admin/AdminBadgePanel";

const MOCK_NAV_GROUPS = [
  {
    label: null,
    items: [{ label: "ภาพรวม", icon: LayoutGrid, active: false }],
  },
  {
    label: "ข้อมูลค่าย",
    items: [
      { label: "ผู้เข้าค่าย", icon: Users, active: false },
      { label: "บ้าน", icon: Flag, active: false },
      { label: "เหรียญตรา", icon: Award, active: true },
    ],
  },
  {
    label: "เนื้อหา",
    items: [
      { label: "ข้อความ", icon: MessageSquare, active: false },
      { label: "LG Wrap", icon: BarChart2, active: false },
      { label: "จดหมาย", icon: Mail, active: false },
      { label: "FAQ", icon: HelpCircle, active: false },
    ],
  },
  {
    label: "ระบบ",
    items: [{ label: "บันทึกการแก้ไข", icon: History, active: false }],
  },
] as const;

export function DevAdminBadgesClient() {
  const [notice, setNotice] = useState<AdminBadgeNotification | null>(null);

  return (
    <div className="flex min-h-dvh bg-[#f7f6ee] text-[#081738] print:block print:bg-white">
      {/* Mock Admin Sidebar (dev-only shell; real sidebar comes from Issue [07]) */}
      <aside className="hidden w-[236px] shrink-0 flex-col justify-between bg-[#0c1637] px-4 py-6 text-[#feffed] lg:flex print:hidden">
        <div className="space-y-6">
          <div className="px-2">
            <p className="font-serif text-lg font-bold tracking-[0.14em] text-[#dbbcf5]">
              LG PASSPORT
            </p>
            <p className="text-[11px] text-[#94a3b8]">ระบบผู้ดูแล (Dev Mock)</p>
          </div>

          <nav aria-label="เมนูผู้ดูแล (mock)" className="space-y-5">
            {MOCK_NAV_GROUPS.map((group, gIdx) => (
              <div key={gIdx} className="space-y-1">
                {group.label && (
                  <p className="px-2.5 pb-1 text-[11px] font-semibold text-[#64748b]">
                    {group.label}
                  </p>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium ${
                        item.active
                          ? "bg-[#242c5c] text-white"
                          : "text-[#cbd5e1]/80"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <p className="px-2 text-[10px] text-[#64748b]">
          Sidebar mock สำหรับพรีวิว (IT-225)
        </p>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top White Bar */}
        <header className="flex h-16 items-center justify-between border-b border-[#e5e3d8] bg-white px-6 print:hidden">
          <p className="text-sm text-[#64748b]">
            เหรียญตรา / <strong className="text-[#081738]">18 บูธ</strong>
          </p>

          <div className="flex items-center gap-3">
            {notice && (
              <div
                role="status"
                className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                  notice.type === "success"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                {notice.message}
              </div>
            )}

            <div className="hidden text-right sm:block">
              <p className="text-xs font-bold text-[#081738]">พี่ไอซ์</p>
              <p className="text-[11px] text-[#64748b]">super_admin</p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#444594] text-xs font-bold text-white">
              อ
            </span>
            <span className="hidden items-center gap-1.5 rounded-xl border border-[#dcdad0] px-3 py-1.5 text-xs font-medium text-[#475569] sm:inline-flex">
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>ออกจากระบบ</span>
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-6 print:max-w-none print:p-0">
          <AdminBadgePanel onNotify={setNotice} />
        </main>
      </div>
    </div>
  );
}
