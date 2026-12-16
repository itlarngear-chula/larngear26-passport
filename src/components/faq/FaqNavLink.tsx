"use client";

import { CircleQuestionMark } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

/** Link to the Camper FAQ page. The app shell places it in the nav. */
export function FaqNavLink({ className }: { className?: string }) {
  const isActive = usePathname() === "/faq";

  return (
    <Link
      href="/faq"
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "text-button focus-visible:outline-neon-cyan inline-flex min-h-11 items-center gap-2 rounded-lg px-3 transition focus-visible:outline-2 focus-visible:outline-offset-2",
        isActive && "bg-house-soft text-house-on-soft",
        className,
      )}
    >
      <CircleQuestionMark aria-hidden className="size-5 shrink-0" />
      คำถามที่พบบ่อย
    </Link>
  );
}
