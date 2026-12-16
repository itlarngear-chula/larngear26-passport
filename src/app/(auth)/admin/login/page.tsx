import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminLoginForm } from "@/components/auth/AdminLoginForm";
import { LoginBackground } from "@/components/auth/LoginBackground";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบผู้ดูแล | LG26 Passport",
};

// TODO: match UXUI-02 once the admin login frame is available. Until then
// it shares the camper login background.
export default function AdminLoginPage() {
  return (
    <main className="bg-plain-cream relative flex min-h-dvh flex-1 flex-col overflow-hidden">
      <LoginBackground />
      <Suspense fallback={null}>
        <AdminLoginForm />
      </Suspense>
    </main>
  );
}
