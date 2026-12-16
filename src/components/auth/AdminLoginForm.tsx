"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";
import { AUTH_ROUTES, sanitizeReturnTo } from "@/config/routes";
import { useAuth } from "@/hooks/useAuth";
import { AuthError, getErrorMessage } from "@/lib/auth/errors";

// BE-03 admin login: the identifier is a student ID of 1–32 digits.
const STUDENT_ID_PATTERN = /^[0-9]{1,32}$/;

type FieldErrors = { identifier?: string; password?: string };

function validateStudentId(value: string) {
  const id = value.trim();
  if (!id) return "กรุณากรอกรหัสนักศึกษา";
  if (!STUDENT_ID_PATTERN.test(id)) return "รหัสนักศึกษาต้องเป็นตัวเลขเท่านั้น";
  return undefined;
}

function validatePassword(value: string) {
  if (!value) return "กรุณากรอกรหัสผ่าน";
  return undefined;
}

export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, status, adminLogin, logout, isLoggingIn, isLoggingOut } =
    useAuth();
  // Back to the admin page they came from, else admin home ([07]).
  const returnTo = sanitizeReturnTo(
    searchParams.get("returnTo"),
    AUTH_ROUTES.adminHome,
    { disallowGroups: ["camper", "public"] },
  );

  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const idRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // Signed in as admin already, or just now: leave /admin/login.
  const isAdmin = user?.role === "admin";
  useEffect(() => {
    if (isAdmin) router.replace(returnTo);
  }, [isAdmin, router, returnTo]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const errors: FieldErrors = {
      identifier: validateStudentId(studentId),
      password: validatePassword(password),
    };
    setFieldErrors(errors);
    // Move focus so keyboard and screen-reader users hear what's wrong.
    if (errors.identifier) return idRef.current?.focus();
    if (errors.password) return passwordRef.current?.focus();

    try {
      await adminLogin({ identifier: studentId.trim(), password });
      // The redirect happens in the effect above.
    } catch (err) {
      setFormError(getErrorMessage(err));
      if (err instanceof AuthError && err.code === "INVALID_CREDENTIALS") {
        setPassword("");
        // Wait until the input is no longer disabled.
        setTimeout(() => passwordRef.current?.focus());
      }
    }
  }

  // Checking the session, or an admin about to be redirected.
  if (status === "loading" || isAdmin) {
    return (
      <div
        role="status"
        className="text-body text-background-900 relative flex flex-1 items-center justify-center"
      >
        กำลังโหลด…
      </div>
    );
  }

  // A camper session can't use the admin area: say so, offer to sign out.
  if (user?.role === "camper") {
    return (
      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-10">
        <div role="alert" className="flex flex-col gap-2">
          <h1 className="text-th-h2 text-background-900">
            หน้านี้สำหรับผู้ดูแลเท่านั้น
          </h1>
          <p className="text-body text-background-900">
            ตอนนี้คุณเข้าสู่ระบบในฐานะผู้เข้าค่าย
            หากต้องการเข้าใช้งานในฐานะผู้ดูแล กรุณาออกจากระบบก่อน
          </p>
        </div>
        <Button
          variant="navy"
          className="w-full"
          disabled={isLoggingOut}
          onClick={() => void logout()}
        >
          {isLoggingOut ? "กำลังออกจากระบบ…" : "ออกจากระบบ"}
        </Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="relative mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-6 pt-52 pb-16 md:flex-none md:py-24 md:pt-52"
    >
      {/* "ยินดีต้อนรับ" is the lavender Noto Sans Thai 700 32/48 title from
          the design (same style as the camper login), set as real text
          rather than the exported SVG outlines so it stays accessible. */}
      <h1 className="flex flex-col items-center text-center">
        <span className="text-plain-lavender font-sans text-[2rem] leading-12 font-bold">
          ยินดีต้อนรับ
        </span>
        <span className="text-th-h2 text-background-900">
          เข้าสู่ระบบผู้ดูแล
        </span>
      </h1>

      <div className="flex flex-col gap-4">
        <TextField
          ref={idRef}
          label="รหัสนักศึกษา"
          name="identifier"
          inputMode="numeric"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={studentId}
          onChange={(e) => setStudentId(e.target.value)}
          onBlur={() =>
            setFieldErrors((prev) => ({
              ...prev,
              identifier: validateStudentId(studentId),
            }))
          }
          onClear={() => setStudentId("")}
          error={fieldErrors.identifier}
          disabled={isLoggingIn}
        />

        <TextField
          ref={passwordRef}
          label="รหัสผ่าน"
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          disabled={isLoggingIn}
        />

        {formError && (
          <p role="alert" className="text-body-sm text-status-error">
            {formError}
          </p>
        )}
      </div>

      <Button
        type="submit"
        disabled={isLoggingIn}
        className="mt-auto w-full md:mt-4"
      >
        {isLoggingIn ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
      </Button>
    </form>
  );
}
