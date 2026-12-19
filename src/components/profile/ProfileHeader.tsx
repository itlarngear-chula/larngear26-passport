"use client";

import { Camera, Share } from "lucide-react";
import Image from "next/image";
import { useHouseTheme } from "@/hooks/useHouseTheme";
import { DEFAULT_AVATAR_URL } from "@/lib/camper/avatar-keys";
import type { CamperProfile } from "@/types/camper";
import { departmentBadge } from "./department-badge";

type ProfileHeaderProps = {
  profile: CamperProfile;
  avatarUrl: string;
  onChangeAvatar: () => void;
  onShare: () => void;
};

// Figma "Profile Content" (UI page, 1066:2043).
export function ProfileHeader({
  profile,
  avatarUrl,
  onChangeAvatar,
  onShare,
}: ProfileHeaderProps) {
  return (
    <header className="relative">
      <Cover />
      <div className="relative mx-auto max-w-[600px] px-6 pt-24.5 md:pt-39.5">
        <HouseFlag />
        {/* before: makes the area to tap 44px. */}
        <button
          type="button"
          aria-label="แชร์โปรไฟล์"
          onClick={onShare}
          className="bg-background-900/60 text-plain-sky focus-visible:outline-neon-cyan absolute top-4 left-6 flex size-8 items-center justify-center rounded-full before:absolute before:-inset-1.5 focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Share aria-hidden className="size-5" />
        </button>

        <div className="border-background-900 relative size-30 rounded-full border-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- uploads
              are on Supabase, which next/image would need configuring for. */}
          <img
            src={avatarUrl}
            alt="รูปโปรไฟล์"
            onError={(e) => {
              if (!e.currentTarget.src.endsWith(DEFAULT_AVATAR_URL))
                e.currentTarget.src = DEFAULT_AVATAR_URL;
            }}
            className="bg-base-white size-full rounded-full object-cover"
          />
          <button
            type="button"
            aria-label="เปลี่ยนรูปโปรไฟล์"
            onClick={onChangeAvatar}
            className="bg-neon-navy text-plain-cream focus-visible:outline-neon-cyan absolute -right-1 -bottom-1 flex size-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Camera aria-hidden className="size-6" />
          </button>
        </div>

        <h1 className="text-th-h1 text-plain-cream mt-3 wrap-anywhere">
          {/* An Admin can clear the display name. */}
          {profile.displayName ?? profile.nickname ?? profile.lgId}
        </h1>
        <div className="mt-1 flex items-center gap-2">
          <p className="text-input text-plain-cream shrink-0">
            @{profile.lgId}
          </p>
          <p className="text-button text-plain-sky flex h-6 min-w-0 items-center gap-2 rounded bg-[#171b4a] px-2">
            <span aria-hidden>✦</span>
            <span className="truncate">
              {departmentBadge(profile.department)}
            </span>
          </p>
        </div>
      </div>
    </header>
  );
}

// Figma "Cover Image" (1063:1493): the art, tinted 20% with the house color.
function Cover() {
  return (
    <div className="absolute inset-x-0 top-0 isolate h-40 overflow-hidden md:h-55">
      <Image
        src="/images/profile/cover.webp"
        alt=""
        fill
        loading="eager"
        sizes="100vw"
        className="object-cover object-bottom"
      />
      <div className="bg-house-primary/20 absolute inset-0 mix-blend-color" />
    </div>
  );
}

// Figma "Profile Decoration" (1066:1547). No flag without a house.
function HouseFlag() {
  const { theme, isFallback } = useHouseTheme();
  if (isFallback) return null;

  return (
    <div className="absolute top-0 right-6 flex w-28 flex-col items-center">
      <span className="bg-house-primary h-8 w-0.5" />
      <span className="bg-house-primary h-2 w-full rounded-full" />
      <Image
        src={`/images/profile/flag-${theme.key}.png`}
        alt="ธงบ้าน"
        width={96}
        height={177}
        loading="eager"
        className="border-house-primary border"
      />
    </div>
  );
}
