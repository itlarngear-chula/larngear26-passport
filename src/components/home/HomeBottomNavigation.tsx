"use client";

import { Gamepad2, House, Star, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AUTH_ROUTES } from "@/config/routes";

const NAV_ITEMS = [
  { href: AUTH_ROUTES.camperHome, label: "Home", Icon: House },
  { href: "/games", label: "Game", Icon: Gamepad2 },
  { href: "/board", label: "Board", Icon: Star },
  { href: "/profile", label: "Profile", Icon: UserRound },
] as const;

type NavHref = (typeof NAV_ITEMS)[number]["href"];

/*
 * Each page mounts its own copy of the bar, so a client-side route change
 * unmounts the old one. Remembering the last active slot here lets the new
 * bar start where the old one was and slide the pill across, which makes the
 * switch read as one continuous movement instead of a jump.
 */
let lastActiveIndex: number | null = null;

function indexFor(pathname: string, activeHref?: NavHref) {
  if (activeHref)
    return NAV_ITEMS.findIndex((item) => item.href === activeHref);
  return NAV_ITEMS.findIndex(({ href }) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href),
  );
}

interface HomeBottomNavigationProps {
  /** Highlight this tab when the route itself isn't one of the four, e.g. the badge scan page lives under Profile. */
  activeHref?: NavHref;
  /** Positioning only. Defaults to a bar floating above the bottom of the viewport. */
  className?: string;
}

export function HomeBottomNavigation({
  activeHref,
  className = "fixed inset-x-4 bottom-6 mx-auto max-w-[400px]",
}: HomeBottomNavigationProps) {
  const pathname = usePathname();
  const routeIndex = indexFor(pathname, activeHref);
  const [pillIndex, setPillIndex] = useState(
    () => lastActiveIndex ?? routeIndex,
  );

  // Slide from the previous page's slot to this page's slot after mount.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPillIndex(routeIndex));
    lastActiveIndex = routeIndex;
    return () => cancelAnimationFrame(frame);
  }, [routeIndex]);

  return (
    <nav
      aria-label="เมนูหลัก"
      className={`border-background-400 bg-plain-cream/85 z-30 h-16 rounded-full border-3 px-1.5 backdrop-blur-md ${className}`}
    >
      <ul className="relative flex h-full items-center">
        {/* Active pill: one element that moves between slots. */}
        <li
          aria-hidden="true"
          className="bg-background-400 pointer-events-none absolute top-1/2 left-0 h-[52px] w-1/4 -translate-y-1/2 rounded-[26px] shadow-[0_4px_12px_rgb(63_63_149/0.35)] transition-[translate,opacity] duration-500 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none"
          style={{
            translate: `${Math.max(pillIndex, 0) * 100}% -50%`,
            opacity: pillIndex < 0 ? 0 : 1,
          }}
        />
        {NAV_ITEMS.map(({ href, label, Icon }, index) => {
          const active = index === routeIndex;
          const lit = index === pillIndex;
          return (
            <li key={label} className="relative z-10 flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`group flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-[26px] transition-colors duration-300 ${
                  lit
                    ? "text-plain-cream"
                    : "text-background-400 hover:bg-background-400/10"
                }`}
              >
                <Icon
                  aria-hidden="true"
                  className={`size-5 transition-transform duration-500 ease-[cubic-bezier(0.34,1.6,0.64,1)] motion-reduce:transition-none ${
                    lit ? "-translate-y-0.5 scale-110" : "group-active:scale-90"
                  }`}
                  strokeWidth={2}
                />
                <span className="text-[11px] font-semibold">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
