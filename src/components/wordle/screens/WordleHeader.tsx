/* eslint-disable @next/next/no-img-element */
"use client";

export interface WordleHeaderProps {
  camperName: string;
  camperAvatarUrl?: string | null;
  onBackToGames: () => void;
}

/**
 * Top bar matching Figma Wordle frames (872:4153 - 872:4586):
 * Left pill "← เกมส์", right pill with camper display name and avatar.
 */
export function WordleHeader({
  camperName,
  camperAvatarUrl,
  onBackToGames,
}: WordleHeaderProps) {
  const initial = camperName.trim().slice(0, 1).toUpperCase() || "น";

  return (
    <header className="relative z-20 flex w-full items-center justify-between gap-2 px-5 pt-4 pb-2">
      <button
        type="button"
        onClick={onBackToGames}
        className="inline-flex h-[40px] items-center justify-center rounded-full border-2 border-[#e1c3fd] bg-[#c5e9f9] px-5 text-[15px] font-medium text-[#7f26ba] shadow-sm transition hover:brightness-95 active:scale-95"
      >
        ← เกมส์
      </button>

      <div className="inline-flex h-[40px] max-w-[168px] items-center gap-2 rounded-full border-2 border-[#e2c6fe] bg-[#c5e9f9] py-1 pr-1.5 pl-4 text-[#7f26ba] shadow-sm">
        <span className="truncate text-[15px] font-medium">{camperName}</span>
        {camperAvatarUrl ? (
          <img
            src={camperAvatarUrl}
            alt={camperName}
            className="h-[30px] w-[30px] shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-[#e2c6fe] text-xs font-bold text-[#7f26ba]"
          >
            {initial}
          </span>
        )}
      </div>
    </header>
  );
}
