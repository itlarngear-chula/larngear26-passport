import { type NextRequest, NextResponse } from "next/server";
import { logAdminAction } from "@/lib/admin/audit";
import {
  adminJson,
  CamperApiError,
  invalidField,
  readAdminJson,
  requireUuid,
} from "@/lib/admin/campers";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import type { AdminRole } from "@/lib/auth/types";

interface AdminRow {
  id: string;
  student_id: string;
  role: AdminRole;
  created_at: string;
  updated_at: string;
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireAdminPermission(request, "admins.manage");
  if (!auth.ok) return auth.response;

  try {
    const { id: rawId } = await params;
    const id = requireUuid(rawId, "id");
    const body = await readAdminJson(request);
    const nextRole: AdminRole | null =
      body.role === "super_admin"
        ? "super_admin"
        : body.role === "staff"
          ? "staff"
          : null;

    if (!nextRole) {
      invalidField("role", 'สิทธิ์ต้องเป็น "staff" หรือ "super_admin" เท่านั้น');
    }

    if (id === auth.user.id && nextRole !== "super_admin") {
      invalidField("role", "ไม่สามารถลดสิทธิ์บัญชีผู้ดูแลของตัวเองได้");
    }

    const db = authDatabase();
    const { data: current, error: fetchError } = await db
      .from("admins")
      .select("id,student_id,role,created_at,updated_at")
      .eq("id", id)
      .maybeSingle<AdminRow>();

    if (fetchError) throw fetchError;
    if (!current) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND" } },
        { status: 404, headers: AUTH_NO_STORE },
      );
    }

    if (current.role === "super_admin" && nextRole === "staff") {
      const { count, error: countError } = await db
        .from("admins")
        .select("id", { count: "exact", head: true })
        .eq("role", "super_admin");
      if (countError) throw countError;
      if ((count ?? 0) <= 1) {
        return NextResponse.json(
          {
            error: {
              code: "CONFLICT",
              details: [
                {
                  field: "role",
                  message: "ระบบต้องมีบัญชี super_admin อย่างน้อย 1 คนเสมอ",
                },
              ],
            },
          },
          { status: 409, headers: AUTH_NO_STORE },
        );
      }
    }

    if (current.role === nextRole) {
      return adminJson({
        admin: {
          id: current.id,
          studentId: current.student_id,
          role: current.role,
          createdAt: current.created_at,
          updatedAt: current.updated_at,
        },
      });
    }

    const { data: updated, error: updateError } = await db
      .from("admins")
      .update({ role: nextRole })
      .eq("id", id)
      .select("id,student_id,role,created_at,updated_at")
      .single<AdminRow>();

    if (updateError || !updated) throw updateError ?? new Error("Update failed");

    await logAdminAction(auth.user, {
      action: "admins.update",
      entityId: updated.id,
      before: { role: current.role },
      after: { role: updated.role },
    });

    return adminJson({
      admin: {
        id: updated.id,
        studentId: updated.student_id,
        role: updated.role,
        createdAt: updated.created_at,
        updatedAt: updated.updated_at,
      },
    });
  } catch (error) {
    if (error instanceof CamperApiError) {
      return NextResponse.json(
        { error: { code: error.code, details: error.details } },
        { status: error.status, headers: AUTH_NO_STORE },
      );
    }
    console.error("Failed to update admin role", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
