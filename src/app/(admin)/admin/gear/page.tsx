import type { Metadata } from "next";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { AdminPageHeader } from "@/components/admin/ui";
import { AdminGearDashboard } from "@/components/gear/AdminGearDashboard";

export const metadata: Metadata = { title: "จัดการ Gear | LG26 Passport" };

export default function AdminGearPage() {
  return (
    <AdminPermissionGate permission="gear.read">
      <div className="space-y-6">
        <AdminPageHeader title="จัดการ Gear" />
        <AdminGearDashboard />
      </div>
    </AdminPermissionGate>
  );
}
