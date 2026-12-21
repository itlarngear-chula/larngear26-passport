/* eslint-disable @next/next/no-img-element */
"use client";

import { DEFAULT_AVATAR_URL } from "@/lib/camper/avatar-keys";

export interface WordleHeaderProps {
  camperName: string;
  camperAvatarUrl?: string | null;
  onBackToGames: () => void;
}

/**
 * Top bar matching Figma Wordle frames (872:4153 - 872:4586) enriched with
 * LG26 cosmic CI details (starry navy glass strip, 4-point sparkles, lavender trim).
 */
export function WordleHeader({
  camperName,
  camperAvatarUrl,
  onBackToGames,
}: WordleHeaderProps) {
  const initial = camperName.trim().slice(0, 1).toUpperCase() || "น";

  return (
    <header className="border-plain-lavender/30 from-background-900/80 via-background-500/65 to-background-500/30 relative z-20 w-full overflow-hidden border-b bg-gradient-to-b px-4 pt-3.5 pb-3 backdrop-blur-md">
      {/* Subtle LG26 CI cosmic sparkle pattern */}
      <svg
        aria-hidden="true"
        viewBox="0 0 402 64"
        fill="none"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        preserveAspectRatio="none"
      >
        {/* Soft dashed passport orbit arc */}
        <path
          d="M-12 52 Q 110 8 201 36 T 414 14"
          stroke="#dbbcf5"
          strokeOpacity="0.32"
          strokeWidth="1.2"
          strokeDasharray="4 6"
        />
        {/* 4-point CI stars */}
        <path
          d="M156 14 L158 19 L163 21 L158 23 L156 28 L154 23 L149 21 L154 19 Z"
          fill="#f9eb4c"
          fillOpacity="0.8"
        />
        <path
          d="M248 40 L249.5 44 L253.5 45.5 L249.5 47 L248 51 L246.5 47 L242.5 45.5 L246.5 44 Z"
          fill="#dbbcf5"
          fillOpacity="0.85"
        />
        <circle cx="132" cy="48" r="1.5" fill="#feffed" fillOpacity="0.65" />
        <circle cx="268" cy="18" r="1.8" fill="#8efdea" fillOpacity="0.65" />
      </svg>

      <div className="relative z-10 flex w-full items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToGames}
          className="inline-flex h-[38px] shrink-0 items-center justify-center rounded-full border-2 border-[#e1c3fd] bg-[#c5e9f9] px-4 text-[14px] font-semibold text-[#7f26ba] shadow-[0_2px_12px_rgba(219,188,245,0.35)] transition hover:brightness-95 active:scale-95"
        >
          ← เกมส์
        </button>

        {/* Center LG26 CI Wordle emblem */}
        <div
          aria-hidden="true"
          className="border-plain-lavender/35 bg-background-900/55 text-plain-cream/90 flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] shadow-inner"
        >
          <span className="text-neon-yellow">✦</span>
          <span>WORDLE</span>
          <span className="text-plain-lavender">✦</span>
        </div>

        <div className="inline-flex h-[38px] max-w-[144px] shrink-0 items-center gap-1.5 rounded-full border-2 border-[#e2c6fe] bg-[#c5e9f9] py-1 pr-1 pl-3.5 text-[#7f26ba] shadow-[0_2px_12px_rgba(219,188,245,0.35)]">
          <span className="truncate text-[14px] font-semibold">
            {camperName}
          </span>
          {camperAvatarUrl ? (
            <img
              src={camperAvatarUrl}
              alt={camperName}
              // A picture that does not load becomes the default one.
              onError={({ currentTarget }) => {
                if (!currentTarget.src.endsWith(DEFAULT_AVATAR_URL))
                  currentTarget.src = DEFAULT_AVATAR_URL;
              }}
              className="h-[28px] w-[28px] shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full bg-[#e2c6fe] text-xs font-bold text-[#7f26ba]"
            >
              {initial}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
