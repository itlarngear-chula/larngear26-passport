import { Gamepad2, House, Star, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AUTH_ROUTES } from "@/config/routes";

const NAV_ITEMS = [
  { href: AUTH_ROUTES.camperHome, label: "Home", Icon: House },
  { href: "/games", label: "Game", Icon: Gamepad2 },
  { href: "/board", label: "Board", Icon: Star },
  { href: "/profile", label: "Profile", Icon: UserRound },
] as const;

export function HomeBottomNavigation() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main navigation"
      className="border-background-400 bg-plain-cream/73 fixed inset-x-0 bottom-0 z-30 mx-auto h-[62px] w-full max-w-[400px] -translate-y-5 rounded-full border-3"
    >
      <ul className="flex h-full w-full items-center px-7">
        {NAV_ITEMS.map(({ href, label, Icon }) => {
          const active =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={label} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`mx-auto flex h-12 w-full max-w-[69px] flex-col items-center justify-center rounded-[30px] text-base leading-none font-semibold transition-colors ${
                  active
                    ? "bg-background-400 text-plain-cream"
                    : "text-background-400"
                }`}
              >
                <Icon aria-hidden="true" className="size-6" strokeWidth={2} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
