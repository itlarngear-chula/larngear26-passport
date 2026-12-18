import { type NextRequest, NextResponse } from "next/server";
import { logAdminAction } from "@/lib/admin/audit";
import {
  adminJson,
  CamperApiError,
  invalidField,
  readAdminJson,
} from "@/lib/admin/campers";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import type { AdminRole } from "@/lib/auth/types";

const STUDENT_ID_PATTERN = /^[0-9]{1,32}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AdminRow {
  id: string;
  student_id: string;
  role: AdminRole;
  created_at: string;
  updated_at: string;
}

function toAdminResponse(row: AdminRow) {
  return {
    id: row.id,
    studentId: row.student_id,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminPermission(request, "admins.manage");
  if (!auth.ok) return auth.response;

  try {
    const { data, error } = await authDatabase()
      .from("admins")
      .select("id,student_id,role,created_at,updated_at")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });

    if (error) throw error;
    return adminJson({
      items: (data as Array<AdminRow>).map(toAdminResponse),
    });
  } catch (error) {
    console.error("Failed to list admins", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}

export async function POST(request: NextRequest) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireAdminPermission(request, "admins.manage");
  if (!auth.ok) return auth.response;

  try {
    const body = await readAdminJson(request);
    const studentId =
      typeof body.studentId === "string" ? body.studentId.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role = body.role === "super_admin" ? "super_admin" : body.role === "staff" ? "staff" : null;

    if (!STUDENT_ID_PATTERN.test(studentId)) {
      invalidField("studentId", "รหัสนิสิตต้องเป็นตัวเลข 1–32 หลัก");
    }
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      invalidField("email", "รูปแบบอีเมลไม่ถูกต้อง");
    }
    const pwBytes = Buffer.byteLength(password, "utf8");
    if (password.length < 12 || pwBytes > 72 || password.includes("\0")) {
      invalidField("password", "รหัสผ่านต้องยาว 12–72 ตัวอักษร (UTF-8)");
    }
    if (!role) {
      invalidField("role", 'สิทธิ์ต้องเป็น "staff" หรือ "super_admin" เท่านั้น');
    }

    const db = authDatabase();
    const { data: existing, error: lookupError } = await db
      .from("admins")
      .select("id")
      .eq("student_id", studentId)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (existing) {
      return NextResponse.json(
        {
          error: {
            code: "CONFLICT",
            details: [
              { field: "studentId", message: "รหัสนิสิตนี้มีบัญชีผู้ดูแลอยู่แล้ว" },
            ],
          },
        },
        { status: 409, headers: AUTH_NO_STORE },
      );
    }

    const { data: account, error: createError } =
      await db.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

    if (createError || !account.user) {
      return NextResponse.json(
        {
          error: {
            code: "CONFLICT",
            details: [
              {
                field: "email",
                message: "ไม่สามารถสร้างบัญชี Auth ได้ อีเมลนี้อาจถูกใช้งานแล้ว",
              },
            ],
          },
        },
        { status: 409, headers: AUTH_NO_STORE },
      );
    }

    const { data: inserted, error: insertError } = await db
      .from("admins")
      .insert({
        student_id: studentId,
        auth_user_id: account.user.id,
        role,
      })
      .select("id,student_id,role,created_at,updated_at")
      .single<AdminRow>();

    if (insertError || !inserted) {
      const { data: linked } = await db
        .from("admins")
        .select("id,student_id,role,created_at,updated_at")
        .eq("auth_user_id", account.user.id)
        .maybeSingle<AdminRow>();
      if (!linked) {
        await db.auth.admin.deleteUser(account.user.id);
        throw insertError ?? new Error("Failed to insert admin record.");
      }
      await logAdminAction(auth.user, {
        action: "admins.create",
        entityId: linked.id,
        after: { role: linked.role },
      });
      return adminJson({ admin: toAdminResponse(linked) }, 201);
    }

    await logAdminAction(auth.user, {
      action: "admins.create",
      entityId: inserted.id,
      after: { role: inserted.role },
    });

    return adminJson({ admin: toAdminResponse(inserted) }, 201);
  } catch (error) {
    if (error instanceof CamperApiError) {
      return NextResponse.json(
        { error: { code: error.code, details: error.details } },
        { status: error.status, headers: AUTH_NO_STORE },
      );
    }
    console.error("Failed to create admin", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
