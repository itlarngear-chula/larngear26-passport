"use client";

import { HelpCircle } from "lucide-react";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { AdminPageHeader, EmptyState } from "@/components/admin/ui";

/**
 * Thin shell route for [06] FAQ management panel.
 * Swap EmptyState with `<AdminFaqPanel onNotify={toNotifyCallback()} />`
 * once IT-06-FE-04 is merged to main.
 */
export default function AdminFaqPage() {
  return (
    <AdminPermissionGate permission="faq.manage">
      <div className="space-y-6">
        <AdminPageHeader
          title="FAQ"
          subtitle="จัดการหมวดหมู่และคำถามที่พบบ่อยสำหรับผู้เข้าค่าย"
        />
        <EmptyState
          icon={<HelpCircle className="h-5 w-5" />}
          title="รอเชื่อมแผงจัดการ FAQ (IT-06-FE-04)"
          description="เส้นทาง /admin/faq และสิทธิ์ faq.manage พร้อมใช้งานแล้ว เมื่อ AdminFaqPanel ถูกรวมเข้า main สามารถเสียบแทนที่ตรงนี้ได้ทันที"
        />
      </div>
    </AdminPermissionGate>
  );
}
