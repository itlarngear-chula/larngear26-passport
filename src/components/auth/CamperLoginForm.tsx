"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { TextField } from "../ui/TextField";
import { useAuth } from "@/hooks/useAuth";
import { AuthError, getErrorMessage } from "@/lib/auth/errors";
import type { AuthUser } from "@/lib/auth/types";

const HOME_PATH = "/";
const SETUP_PATH = "/setup";

// TODO: use user.onboardingCompleted once BE-02 returns it.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- used once BE-02 adds onboardingCompleted
function getPostLoginPath(user: AuthUser) {
  const isFirstTime = false;
  return isFirstTime ? SETUP_PATH : HOME_PATH;
}
const LG_ID_PATTERN = /^[A-Za-z0-9_-]{2,32}$/;

type FieldErrors = { id?: string; password?: string };

function validate(userid: string, password: string) {
  const errors: FieldErrors = {};
  const id = userid.trim();
  if (!id) errors.id = "กรุณากรอก LG ID";
  else if (!LG_ID_PATTERN.test(id)) errors.id = "รูปแบบ LG ID ไม่ถูกต้อง";
  if (!password) errors.password = "กรุณากรอกรหัสผ่าน";
  return errors;
}
export function CamperLoginForm() {
  const router = useRouter();
  const { user, status, login, isLoggingIn } = useAuth();

  const [id, setid] = useState("");
  const [password, setPassword] = useState("");
  const [FieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormErrors] = useState<string | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (status == "authenticated" && user) {
      router.replace(getPostLoginPath(user));
    }
  }, [status, user, router]);
  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormErrors(null);
    const errors = validate(id, password);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      await login({ identifier: id.trim(), password });
      // redirect เกิดใน useEffect ด้านบน
    } catch (err) {
      setFormErrors(getErrorMessage(err));
      if (err instanceof AuthError && err.code === "INVALID_CREDENTIALS") {
        setPassword("");
        // Wait until the input is no longer disabled.
        setTimeout(() => passwordRef.current?.focus());
      }
    }
  }
  if (status !== "unauthenticated") {
    return <div className="text-body text-background-900">กำลังโหลด…</div>; // TODO: skeleton ตามดีไซน์
  }
  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="flex w-full max-w-sm flex-col gap-6 md:max-w-md"
    >
      <h1 className="text-th-h1 text-background-900">เข้าสู่ระบบ</h1>

      <TextField
        label="LG ID"
        name="identifier"
        autoComplete="username"
        value={id}
        onChange={(e) => setid(e.target.value)}
        onBlur={() =>
          setFieldErrors((prev) => ({
            ...prev,
            id: validate(id, password).id,
          }))
        }
        onClear={() => setid("")}
        error={FieldErrors.id}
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
        error={FieldErrors.password}
        disabled={isLoggingIn}
      />

      {formError && (
        <p role="alert" className="text-body-sm text-status-error">
          {formError}
        </p>
      )}

      <Button type="submit" disabled={isLoggingIn}>
        {isLoggingIn ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
      </Button>
    </form>
  );
}
