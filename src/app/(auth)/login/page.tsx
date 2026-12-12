import type { Metadata } from "next";
import { CamperLoginForm } from "@/components/auth/CamperLoginForm";
import { LoginBackground } from "@/components/auth/LoginBackground";

export const metadata: Metadata = { title: "เข้าสู่ระบบ | LG26 Passport" };

export default function LoginPage() {
  return (
    <main className="bg-plain-cream relative flex min-h-dvh flex-1 flex-col overflow-hidden">
      <LoginBackground />
      <CamperLoginForm />
    </main>
  );
}
