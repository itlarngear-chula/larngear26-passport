"use client";

import { Mail } from "lucide-react";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { AdminPageHeader, EmptyState } from "@/components/admin/ui";

/**
 * Thin shell route for [05] Letters moderation panel.
 * Swap EmptyState with `<AdminLetterPanel onNotify={toNotifyCallback()} />`
 * once IT-05-FE-05 is merged to main.
 */
export default function AdminLettersPage() {
  return (
    <AdminPermissionGate permission="letters.moderate">
      <div className="space-y-6">
        <AdminPageHeader
          title="จดหมาย"
          subtitle="ตรวจสอบและอนุมัติจดหมายระหว่างผู้เข้าค่าย"
        />
        <EmptyState
          icon={<Mail className="h-5 w-5" />}
          title="รอเชื่อมแผงจัดการจดหมาย (IT-05-FE-05)"
          description="เส้นทาง /admin/letters และสิทธิ์ letters.moderate พร้อมใช้งานแล้ว เมื่อ AdminLetterPanel ถูกรวมเข้า main สามารถเสียบแทนที่ตรงนี้ได้ทันที"
        />
      </div>
    </AdminPermissionGate>
  );
}
