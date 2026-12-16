"use client";

import Link from "next/link";
import { resolveWrapHouseTheme } from "@/components/wrap/theme/wrap-themes";

export interface WrapEntryCardProps {
  houseThemeKey?: string | null;
  houseName?: string | null;
  isOpen?: boolean;
  className?: string;
}

/**
 * Mountable home/navigation entry card for `/wrap` (IT-04-FE-04).
 * Styled with the camper's house theme tokens.
 */
export function WrapEntryCard({
  houseThemeKey,
  houseName,
  isOpen = true,
  className = "",
}: WrapEntryCardProps) {
  const theme = resolveWrapHouseTheme(houseThemeKey, houseName ?? undefined);

  return (
    <Link
      href="/wrap"
      className={`group relative block overflow-hidden rounded-2xl p-5 shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${className}`}
      style={{ backgroundColor: theme.background, color: theme.text }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -bottom-10 h-32 w-32 rounded-full opacity-55 blur-xl transition-transform group-hover:scale-110"
        style={{
          background: `linear-gradient(135deg, ${theme.gradientFrom}, ${theme.gradientTo})`,
        }}
      />

      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p
            className="text-caption font-semibold tracking-wider uppercase"
            style={{ color: theme.accentPrimary }}
          >
            LARNGEAR 26 WRAP
          </p>
          <h3 className="text-th-h2 mt-1 truncate font-bold">
            ย้อนดูเรื่องราวบ้าน{houseName ?? theme.houseName}
          </h3>
          <p className="text-body-sm mt-1 opacity-75">
            {isOpen
              ? "แตะเพื่อเปิดดูความทรงจำตลอด 4 วันของเรา"
              : "เร็ว ๆ นี้ เตรียมพบกับสรุปเรื่องราวค่ายของคุณ"}
          </p>
        </div>

        <span
          className="text-button shrink-0 rounded-full px-4 py-2 font-semibold"
          style={{
            backgroundColor: theme.accentPrimary,
            color: theme.background,
          }}
        >
          {isOpen ? "เปิดดู" : "ดูสถานะ"}
        </span>
      </div>
    </Link>
  );
}
