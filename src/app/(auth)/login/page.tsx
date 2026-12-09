import type { Metadata } from "next";
import { CamperLoginForm } from "@/components/auth/CamperLoginForm";

export const metadata: Metadata = { title: "เข้าสู่ระบบ | LG26 Passport" };

/**
 * Stand-in for the Figma brush-stroke artwork (top and bottom of the
 * "Login" frame). Replace with the exported image once we have the asset.
 */
function BrushBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {/* top strokes */}
      <div className="bg-plain-lavender absolute -top-16 -left-20 h-56 w-80 -rotate-12 rounded-[50%] opacity-80 blur-2xl" />
      <div className="bg-plain-pink absolute -top-10 left-24 h-40 w-72 rotate-6 rounded-[50%] opacity-70 blur-2xl" />
      <div className="bg-neon-yellow absolute -top-20 -right-16 h-56 w-56 rotate-12 rounded-[50%] opacity-50 blur-2xl" />
      <div className="bg-plain-mint absolute top-24 -right-24 h-40 w-64 -rotate-12 rounded-[50%] opacity-80 blur-2xl" />
      {/* bottom strokes */}
      <div className="bg-plain-peach absolute -bottom-16 -left-16 h-56 w-80 rotate-12 rounded-[50%] opacity-80 blur-2xl" />
      <div className="bg-plain-lavender absolute -right-20 -bottom-20 h-64 w-80 -rotate-6 rounded-[50%] opacity-80 blur-2xl" />
      <div className="bg-neon-yellow absolute bottom-24 left-1/3 h-24 w-56 rotate-6 rounded-[50%] opacity-40 blur-2xl" />
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="bg-plain-cream relative flex min-h-dvh flex-1 flex-col overflow-hidden">
      <BrushBackground />
      <CamperLoginForm />
    </main>
  );
}
