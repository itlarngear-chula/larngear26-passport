import type { Metadata } from "next";
import { CamperLoginForm } from "@/components/auth/CamperLoginForm";

export const metadata: Metadata = { title: "เข้าสู่ระบบ | LG26 Passport" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-10">
      <CamperLoginForm />
    </main>
  );
}
