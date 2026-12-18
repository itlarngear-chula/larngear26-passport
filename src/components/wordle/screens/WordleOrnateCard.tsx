/* eslint-disable @next/next/no-img-element */
"use client";

import type { ReactNode } from "react";

export interface WordleOrnateCardProps {
  variant?: "compact" | "tall";
  children: ReactNode;
  className?: string;
}

/**
 * Ornate peach/lavender mascot frame using the exported Figma artwork
 * (`frame-card.png` for Start/Hint/Confirm, `frame-tall.png` for How-to-Play).
 */
export function WordleOrnateCard({
  variant = "compact",
  children,
  className = "",
}: WordleOrnateCardProps) {
  const isTall = variant === "tall";

  return (
    <div
      className={`relative mx-auto w-full max-w-[380px] ${
        isTall ? "min-h-[560px]" : "min-h-[410px]"
      } ${className}`}
    >
      {/* Ornate Figma frame layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <img
          src={
            isTall
              ? "/images/wordle/frame-tall.png"
              : "/images/wordle/frame-card.png"
          }
          alt=""
          className={
            isTall
              ? "absolute top-[-2%] left-[-32.5%] h-[111.3%] w-[168.1%] max-w-none select-none"
              : "absolute top-[-27%] left-[-40.2%] h-[157.7%] w-[181.3%] max-w-none select-none"
          }
        />
      </div>

      {/* Inner safe content area inside the peach frame */}
      <div
        className={`relative z-10 flex h-full flex-col items-center justify-between ${
          isTall ? "px-11 pt-16 pb-14" : "px-9 pt-20 pb-14"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
