/* eslint-disable @next/next/no-img-element */
"use client";

import { Lock } from "lucide-react";

export interface BadgeMedalProps {
  abbreviation: string;
  badgeImage: string | null;
  earned: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-12 w-12",
  md: "h-16 w-16",
  lg: "h-28 w-28",
} as const;

export function BadgeMedal({
  abbreviation,
  badgeImage,
  earned,
  size = "md",
  className = "",
}: BadgeMedalProps) {
  const dim = SIZE_CLASSES[size];

  if (!earned) {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center rounded-full border-2 border-dashed border-[#94a3b8]/45 bg-[#94a3b8]/25 text-[#fcacc9] ${dim} ${className}`}
        aria-hidden="true"
      >
        <Lock
          className={
            size === "lg" ? "h-10 w-10" : size === "sm" ? "h-5 w-5" : "h-6 w-6"
          }
        />
      </div>
    );
  }

  // Booth art has its own shape (square, gear, shield), so show it whole
  // instead of cropping it into the round frame the default icon uses.
  if (badgeImage) {
    return (
      <div className={`relative shrink-0 ${dim} ${className}`}>
        <img
          src={badgeImage}
          alt={abbreviation}
          className="h-full w-full object-contain drop-shadow-[0_0_10px_rgba(219,188,245,0.35)]"
          loading="lazy"
        />
      </div>
    );
  }

  const src = "/images/badges/badge-icon.png";

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full border-2 border-[#dbbcf5]/80 bg-[#fde2c5] shadow-[0_0_18px_rgba(219,188,245,0.35)] ${dim} ${className}`}
    >
      <img
        src={src}
        alt={abbreviation}
        className="h-full w-full object-cover"
        loading="lazy"
      />
    </div>
  );
}
