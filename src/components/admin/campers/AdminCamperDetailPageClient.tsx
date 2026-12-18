"use client";

import { useRouter } from "next/navigation";
import { AdminPermissionGate } from "@/components/admin/AdminPermissionGate";
import { ErrorState } from "@/components/admin/ui";
import { hasAdminRolePermission } from "@/config/admin-nav";
import { useAdminCamper } from "@/hooks/useAdminCampers";
import { useAdminHouses } from "@/hooks/useAdminHouses";
import { useAuth } from "@/hooks/useAuth";
import { getAdminMockScenario, getMockAdminActor } from "@/mocks/admin/mock";
import { getAdminErrorMessage } from "@/types/admin";
import { CamperDetailDrawer } from "./CamperDetailDrawer";

export function AdminCamperDetailPageClient({ camperId }: { camperId: string }) {
  const router = useRouter();
  const { user } = useAuth();
  const mockScenario = getAdminMockScenario();

  const adminRole =
    user?.role === "admin"
      ? user.adminRole
      : mockScenario
        ? getMockAdminActor(mockScenario).adminRole
        : null;

  const isSuperAdmin = adminRole === "super_admin";
  const canEdit = isSuperAdmin && hasAdminRolePermission(adminRole, "campers.write");
  const canReassignHouse = hasAdminRolePermission(adminRole, "campers.reassign");
  const canDeactivate = hasAdminRolePermission(adminRole, "campers.deactivate");
  const canResetOnboarding = hasAdminRolePermission(
    adminRole,
    "campers.onboarding.reset",
  );

  const camperQuery = useAdminCamper(camperId);
  const housesQuery = useAdminHouses();

  return (
    <AdminPermissionGate permission="campers.read">
      {camperQuery.isLoading ? (
        <div
          role="status"
          aria-label="กำลังโหลดข้อมูลผู้เข้าค่าย"
          className="h-64 animate-pulse rounded-2xl bg-[var(--admin-skeleton)]"
        />
      ) : camperQuery.error || !camperQuery.data?.camper ? (
        <ErrorState
          title="ไม่พบข้อมูลผู้เข้าค่าย"
          description={
            camperQuery.error
              ? getAdminErrorMessage(camperQuery.error)
              : "รหัสผู้เข้าค่ายอาจไม่ถูกต้องหรือถูกลบออกจากระบบ"
          }
          retryLabel="กลับหน้ารายชื่อผู้เข้าค่าย"
          onRetry={() => router.push("/admin/campers")}
        />
      ) : (
        <CamperDetailDrawer
          camper={camperQuery.data.camper}
          houses={housesQuery.data?.items ?? []}
          canEdit={canEdit}
          canReassignHouse={canReassignHouse}
          canDeactivate={canDeactivate}
          canResetOnboarding={canResetOnboarding}
          onClose={() => router.push("/admin/campers")}
        />
      )}
    </AdminPermissionGate>
  );
}
