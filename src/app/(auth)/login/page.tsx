import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { CamperLoginForm } from "@/components/auth/CamperLoginForm";

export const metadata: Metadata = { title: "เข้าสู่ระบบ | LG26 Passport" };

/**
 * Figma "Login" frame background (402×874 brush strokes on #FEFFED).
 * Mobile: fills the screen. Desktop (no Figma frame yet): a full-height
 * column in the middle whose left/right edges fade into the page cream
 * (the image's own background is the same #FEFFED), so the strokes don't
 * end in a hard vertical line.
 */
function BrushBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 md:inset-auto md:top-0 md:left-1/2 md:aspect-[402/874] md:h-full md:-translate-x-1/2 md:mask-x-from-85%"
    >
      <Image
        src="/images/login-bg.png"
        alt=""
        fill
        priority
        sizes="(min-width: 768px) 50vh, 100vw"
        className="object-cover"
      />
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="bg-plain-cream relative flex min-h-dvh flex-1 flex-col overflow-hidden">
      <BrushBackground />
      <Suspense fallback={null}>
        <CamperLoginForm />
      </Suspense>
    </main>
  );
}
