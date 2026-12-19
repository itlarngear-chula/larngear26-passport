/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useProfile } from "@/hooks/useProfile";
import { DEFAULT_AVATAR_URL, resolveAvatarUrl } from "@/lib/camper/avatar-url";
import { cn } from "@/lib/cn";

type HomeHeaderProps = {
  /** Shown on the left side, e.g. an icon. Empty when left out. */
  left?: ReactNode;
  className?: string;
};

export function HomeHeader({ left, className }: HomeHeaderProps) {
  const { data } = useProfile();
  const displayName =
    data?.profile.displayName ?? data?.profile.nickname ?? "แคมเปอร์";
  const avatarUrl = resolveAvatarUrl(data?.profile.avatarKey);

  return (
    <header
      className={cn(
        "bg-background-400 mt-3 flex w-full items-center justify-end gap-4 px-3 py-1",
        className,
      )}
    >
      {left && <div className="mr-auto shrink-0">{left}</div>}
      <div className="flex min-w-0 items-center gap-3">
        <div className="min-w-0">
          <p className="text-button-lg text-plain-cream truncate">
            {displayName}
          </p>
        </div>
      </div>
      <Link
        href="/profile"
        aria-label={`โปรไฟล์ของ ${displayName}`}
        className="border-plain-cream/40 bg-background-800 size-12 shrink-0 overflow-hidden rounded-full border-2"
      >
        <img
          src={avatarUrl}
          alt=""
          className="size-full object-cover"
          onError={(event) => {
            if (
              event.currentTarget.getAttribute("src") !== DEFAULT_AVATAR_URL
            ) {
              event.currentTarget.src = DEFAULT_AVATAR_URL;
            }
          }}
        />
      </Link>
    </header>
  );
}
