import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { toHousePictureKey } from "@/lib/wrap/share-card";
import { WavingHouseFlag } from "./HouseFlag";
import "./wrap-invite.css";

export interface WrapEntryCardProps {
  houseName: string;
  houseThemeKey: string | null;
  /** Adds the "new" sticker. */
  isNew?: boolean;
  className?: string;
}

/**
 * The way into `/wrap` from Home: a paper ticket like the ones on the
 * keepsake card, with a stub to tear off on the right.
 */
export function WrapEntryCard({
  houseName,
  houseThemeKey,
  isNew = false,
  className,
}: WrapEntryCardProps) {
  const pictureKey = toHousePictureKey(houseThemeKey);

  return (
    <Link
      href="/wrap"
      aria-label={`เปิดดู Larngear Wrap 26 ของบ้าน${houseName}`}
      className={cn(
        "wi-ticket focus-visible:outline-neon-cyan relative block rounded-xl text-left transition-transform focus-visible:outline-3 focus-visible:outline-offset-4 active:scale-97",
        className,
      )}
    >
      {/* The pole of the house flag stands behind the ticket. */}
      {pictureKey && (
        <svg
          aria-hidden
          viewBox="0 0 24 60"
          className="absolute -top-13 right-10.5 h-15 w-6"
        >
          <rect x="10" y="16" width="4" height="44" fill="#a8693c" />
          <path
            d="m12 1 3.1 6.4 7 .9-5.1 4.9 1.3 6.9L12 16.7l-6.3 3.4L7 13.2 1.9 8.3l7-.9Z"
            fill="#f9eb4c"
            stroke="#a8693c"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      )}
      <span className="wi-ticket-shadow block">
        <span className="wi-ticket-paper bg-plain-pink text-background-900 relative flex h-37 overflow-hidden">
          <span className="border-background-900/35 relative my-2.5 ml-4 flex min-w-0 flex-1 flex-col justify-center rounded-l-md border-[1.5px] border-r-0 pl-4">
            <span className="font-en-decorative text-[27px] leading-none">
              Larngear
            </span>
            <span className="font-en-display -mt-0.5 text-[clamp(1.45rem,calc(16.5vw-28px),2.375rem)] leading-none font-bold whitespace-nowrap">
              WRAP <span className="text-[#fffbe0]">26</span>
            </span>
            <span className="mt-2.5 block truncate text-[15px] leading-snug font-semibold">
              4 วันของบ้าน{houseName}
            </span>
            <span className="block truncate text-[13px] leading-snug">
              เราเก็บไว้ให้หมดแล้ว
            </span>
          </span>

          {/* The stub, behind a line of punched holes. */}
          <span
            className={cn(
              "wi-ticket-stub bg-plain-cream relative flex w-27 shrink-0 justify-center",
              pictureKey ? "items-end pb-3" : "items-center",
            )}
          >
            <span className="bg-background-900 text-plain-cream flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold">
              <Play aria-hidden className="size-3.5 fill-current" />
              เปิดดู
            </span>
          </span>
          <span aria-hidden className="wi-shine" />
        </span>
      </span>

      {/* The flag hangs from its rod, over the top edge of the stub. */}
      {pictureKey && (
        <span
          aria-hidden
          className="absolute -top-7 right-4.5 flex w-18 flex-col items-center"
        >
          <span className="wi-rod relative z-10 block h-1.5 w-18 rounded-full" />
          <WavingHouseFlag
            pictureKey={pictureKey}
            width={58}
            className="wi-flag-shadow -mt-0.5"
          />
        </span>
      )}

      {/* Sits on the top edge of the ticket. */}
      <Image
        src="/images/wrap/v2/crab.png"
        alt=""
        width={74}
        height={52}
        className="wi-crab absolute -top-9 right-31 h-auto w-18.5"
      />
      {isNew && (
        <span className="wi-sticker bg-neon-yellow text-background-900 absolute -top-5 -left-2 flex size-14 items-center justify-center text-[15px] font-bold">
          มาแล้ว!
        </span>
      )}
    </Link>
  );
}
