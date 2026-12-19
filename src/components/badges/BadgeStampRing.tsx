/* eslint-disable @next/next/no-img-element */
"use client";

export interface BadgeStampRingProps {
  boothNumber: number;
  badgeImage: string | null;
  alt: string;
  size?: "md" | "lg";
  animate?: boolean;
}

export function BadgeStampRing({
  boothNumber,
  badgeImage,
  alt,
  size = "lg",
  animate = false,
}: BadgeStampRingProps) {
  const padded = String(boothNumber).padStart(2, "0");
  const outerClass =
    size === "lg" ? "h-[144px] w-[144px]" : "h-[92px] w-[92px]";
  const innerClass = size === "lg" ? "h-[88px] w-[88px]" : "h-[54px] w-[54px]";
  const src = badgeImage ?? "/images/badges/mascot-stamp.png";

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center rounded-full border-2 border-[#dbbcf5]/70 bg-[#1c2159] shadow-[0_0_28px_rgba(219,188,245,0.28)] ${outerClass} ${animate ? "badge-stamp-pop" : ""}`}
    >
      {/* Curved circular stamp ring text matching Figma B1 & B2 */}
      <svg
        viewBox="0 0 144 144"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <path
            id={`stamp-top-${size}-${padded}`}
            d="M 22,72 A 50,50 0 1,1 122,72"
          />
          <path
            id={`stamp-bottom-${size}-${padded}`}
            d="M 16,72 A 56,56 0 0,0 128,72"
          />
        </defs>
        <circle
          cx="72"
          cy="72"
          r="62"
          fill="none"
          stroke="rgba(219,188,245,0.35)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <text fill="#dbbcf5" fontSize="9" fontWeight="600" letterSpacing="2">
          <textPath
            href={`#stamp-top-${size}-${padded}`}
            startOffset="50%"
            textAnchor="middle"
          >
            LARNGEAR PASSPORT
          </textPath>
        </text>
        <text
          fill="#b3cee9"
          fontSize="8.5"
          fontWeight="600"
          letterSpacing="1.8"
        >
          <textPath
            href={`#stamp-bottom-${size}-${padded}`}
            startOffset="50%"
            textAnchor="middle"
          >
            {`BADGE NO. ${padded}`}
          </textPath>
        </text>
      </svg>

      <div
        className={`relative z-10 overflow-hidden rounded-full border-2 border-[#feffed]/80 bg-[#fde4c8] ${innerClass}`}
      >
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      </div>
    </div>
  );
}
