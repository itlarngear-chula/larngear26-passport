"use client";

import Link from "next/link";

export interface WordleGamesEntryCardProps {
  href?: string;
  className?: string;
}

/**
 * Games hub entry card for Wordle matching the Figma Games screen
 * ("From A-B-C to Z / ช่วยมาสอนทีว่าคำนี้คือคำอะไร?" + "เล่นเลย!").
 * Placed alongside Waste Sorting in the Games page without modifying [08].
 */
export function WordleGamesEntryCard({
  href = "/games/wordle",
  className = "",
}: WordleGamesEntryCardProps) {
  return (
    <article
      className={`relative overflow-hidden rounded-[22px] bg-white/95 p-5 shadow-[0_8px_24px_rgba(8,23,56,0.2)] ${className}`}
    >
      {/* Decorative pastel A/B/C letter tiles matching Figma Games card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-4 bottom-3 flex items-end gap-1.5 opacity-90 select-none"
      >
        <span className="flex h-8 w-8 -rotate-12 items-center justify-center rounded-lg bg-[#fff6a8] text-sm font-extrabold text-[#7f26ba] shadow-xs">
          A
        </span>
        <span className="flex h-9 w-9 rotate-6 items-center justify-center rounded-lg bg-[#cbf4ec] text-base font-extrabold text-[#084c61] shadow-xs">
          B
        </span>
        <span className="flex h-8 w-8 -rotate-6 items-center justify-center rounded-lg bg-[#fdd3eb] text-sm font-extrabold text-[#a21caf] shadow-xs">
          C
        </span>
      </div>

      <div className="relative z-10 max-w-[75%]">
        <h2 className="text-[19px] leading-snug font-bold text-[#4c2c85]">
          From A-B-C to Z
        </h2>
        <p className="mt-0.5 text-[15px] leading-snug font-medium text-[#6b3fa0]">
          ช่วยมาสอนทีว่าคำนี้คือคำอะไร?
        </p>

        <Link
          href={href}
          className="bg-plain-lavender mt-4 inline-flex h-[36px] min-w-[118px] items-center justify-center rounded-full px-5 text-sm font-semibold text-[#4c2c85] shadow-xs transition hover:brightness-95 active:scale-95"
        >
          เล่นเลย!
        </Link>
      </div>
    </article>
  );
}
