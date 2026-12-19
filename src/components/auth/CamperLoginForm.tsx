"use client";

import { ChevronLeft } from "lucide-react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "../ui/Button";
import { IconButton } from "../ui/IconButton";
import { TextField } from "../ui/TextField";
import { AUTH_ROUTES, sanitizeReturnTo } from "@/config/routes";
import { useAuth } from "@/hooks/useAuth";
import { AuthError, getErrorMessage } from "@/lib/auth/errors";

// Everyone lands on home. The first-time redirect to /setup is IT-129's
// OnboardingGate, not this page.
const HOME_PATH = AUTH_ROUTES.camperHome;

const LG_ID_PATTERN = /^[A-Za-z0-9_-]{2,32}$/;
// BE-02 verify-camper: the password is exactly eight digits (DDMMYYYY).
const PASSWORD_PATTERN = /^[0-9]{8}$/;

type FieldErrors = { id?: string; password?: string };

function validateId(value: string) {
  const id = value.trim();
  if (!id) return "กรุณากรอกชื่อผู้ใช้";
  if (!LG_ID_PATTERN.test(id))
    return "รูปแบบชื่อผู้ใช้ไม่ถูกต้อง เช่น LG-Z0000";
  return undefined;
}

function validatePassword(value: string) {
  if (!value) return "กรุณากรอกรหัสผ่าน";
  if (!PASSWORD_PATTERN.test(value)) return "รหัสผ่านต้องเป็นตัวเลข 8 หลัก";
  return undefined;
}

export function CamperLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status, login, isLoggingIn } = useAuth();
  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"), HOME_PATH, {
    disallowGroups: ["admin"],
  });

  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const idRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // Signed in already, or just signed in: leave /login.
  useEffect(() => {
    if (status === "authenticated") router.replace(returnTo);
  }, [status, router, returnTo]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    const errors: FieldErrors = {
      id: validateId(id),
      password: validatePassword(password),
    };
    setFieldErrors(errors);
    // Move focus so keyboard and screen-reader users hear what's wrong.
    if (errors.id) return idRef.current?.focus();
    if (errors.password) return passwordRef.current?.focus();

    try {
      await login({ identifier: id.trim(), password });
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

  if (status !== "unauthenticated") {
    // TODO: skeleton from the design.
    return (
      <div
        role="status"
        className="text-body text-background-900 relative flex flex-1 items-center justify-center"
      >
        กำลังโหลด…
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className="relative mx-auto flex w-full max-w-md flex-1 flex-col px-6 pt-6 pb-16 md:flex-none md:py-16"
    >
      <IconButton
        label="ย้อนกลับ"
        icon={<ChevronLeft />}
        onClick={() => router.push(HOME_PATH)}
      />

      {/* Figma 189:558: 160×98 mascot (ig_post-8), then the centered heading. */}
      <div className="mt-6 flex flex-col items-center gap-4">
        <Image
          src="/images/login-mascot.png"
          alt=""
          width={160}
          height={98}
          priority
        />
        {/* Figma "Welcome Text": Noto Sans Thai 700, 32/48, no token yet.
            Lavender alone washes out over the paint swirls behind it, so it
            gets a navy outline (stroke painted under the fill) and a soft
            cream glow, like a sticker sitting on top of the artwork. */}
        <h1 className="text-plain-lavender text-center font-sans text-[2rem] leading-12 font-bold [-webkit-text-stroke:6px_var(--color-background-900)] [paint-order:stroke_fill] [text-shadow:0_0_12px_var(--color-plain-cream)]">
          ยินดีต้อนรับ
        </h1>
      </div>

      <div className="mt-6 flex flex-col gap-4">
        <TextField
          ref={idRef}
          label="ชื่อผู้ใช้"
          placeholder="LG-Z0000"
          hint="ชื่อผู้ใช้อยู่ในอีเมล เช่น LG-Z0000"
          name="identifier"
          autoComplete="username"
          // LG IDs are case-sensitive (docs/api/auth.md): don't let the
          // keyboard change what the camper types.
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={id}
          onChange={(e) => setId(e.target.value)}
          onBlur={() =>
            setFieldErrors((prev) => ({ ...prev, id: validateId(id) }))
          }
          onClear={() => setId("")}
          error={fieldErrors.id}
          disabled={isLoggingIn}
        />

        <TextField
          ref={passwordRef}
          label="รหัสผ่าน"
          type="password"
          // Buddhist Era year, per docs/api/auth.md and LoginRequest. The
          // Figma frame still says ค.ศ.; UXUI-01 to update it to match.
          placeholder="01012544"
          hint="วันเกิด (วัน/เดือน/พ.ศ.) เช่น 01012544"
          name="password"
          inputMode="numeric"
          maxLength={8}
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

      {/* Figma "Login Actions": button pinned near the bottom (64px gap). */}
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
