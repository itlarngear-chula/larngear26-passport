"use client";

import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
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
  if (!id) errors.id = "กรุณากรอกชื่อผู้ใช้";
  else if (!LG_ID_PATTERN.test(id))
    errors.id = "รูปแบบชื่อผู้ใช้ไม่ถูกต้อง เช่น LG-Z0000";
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
    return (
      <div className="text-body text-background-900 relative flex flex-1 items-center justify-center">
        กำลังโหลด…
      </div>
    ); // TODO: skeleton ตามดีไซน์
  }
  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-4 pb-10 md:flex-none md:py-16"
    >
      <IconButton
        label="ย้อนกลับ"
        icon={<ChevronLeft />}
        onClick={() => router.push(HOME_PATH)}
        className="-ml-3"
      />

      {/* Header: IT logo + welcome. Logo is a placeholder until we have the asset. */}
      <div className="mt-24 flex items-center gap-3 md:mt-10">
        <div
          aria-hidden
          className="bg-base-black text-plain-cream ring-base-white flex size-16 shrink-0 items-center justify-center rounded-full font-bold shadow-lg ring-4"
        >
          IT
        </div>
        <h1 className="text-th-accent text-neon-magenta">ยินดีต้อนรับ</h1>
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <TextField
          label="ชื่อผู้ใช้"
          placeholder="LG-Z0000"
          hint="ชื่อผู้ใช้อยู่ในอีเมล เช่น LG-Z0000"
          name="identifier"
          autoComplete="username"
          autoCapitalize="characters"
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
          placeholder="01012001"
          hint="วันเกิด (วัน/เดือน/ค.ศ.) เช่น 01012001"
          name="password"
          inputMode="numeric"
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
      </div>

      {/* Mobile: button sits near the bottom like the Figma frame. */}
      <Button
        type="submit"
        disabled={isLoggingIn}
        className="mt-auto w-full md:mt-10"
      >
        {isLoggingIn ? "กำลังเข้าสู่ระบบ…" : "เข้าสู่ระบบ"}
      </Button>
    </form>
  );
}
