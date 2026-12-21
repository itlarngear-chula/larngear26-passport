"use client";

import { Share } from "lucide-react";
import Link from "next/link";
import { CardArt } from "@/components/profile/CardArt";
import { useMyBadges } from "@/hooks/useBadges";
import { getBadgeErrorMessage } from "@/types/badges";
import { getPreviewBadges } from "./badge-format";
import { BadgeMedal } from "./BadgeMedal";

export interface BadgePreviewProps {
  /** Called when the camper taps "ดูทั้งหมด" to switch to the "เหรียญตรา" profile tab. */
  onViewAll?: () => void;
  /** Optional fallback href when `onViewAll` is not supplied (e.g. `/profile?tab=badges`). */
  viewAllHref?: string;
  /** Called when the camper taps "แชร์". Shows the share button when set. */
  onShare?: () => void;
}

/**
 * Mountable 6-badge preview card for the Profile "หลัก" tab (IT-10-FE-02 / IT-224).
 */
export function BadgePreview({
  onViewAll,
  viewAllHref = "/profile?tab=badges",
  onShare,
}: BadgePreviewProps) {
  const { data, isLoading, error, refetch } = useMyBadges();

  if (isLoading) {
    return (
      <section
        className="rounded-2xl border border-[#dbbcf5]/20 bg-[#171b4a]/85 p-4 text-[#feffed]"
        aria-busy="true"
      >
        <div className="flex items-center justify-between">
          <div className="h-5 w-28 animate-pulse rounded bg-white/15" />
          <div className="h-4 w-16 animate-pulse rounded bg-white/10" />
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <div className="h-16 w-16 animate-pulse rounded-full bg-white/10" />
              <div className="h-3 w-12 animate-pulse rounded bg-white/10" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (!data) {
    return (
      <section className="rounded-2xl border border-rose-400/30 bg-[#171b4a]/85 p-4 text-[#feffed]">
        <p className="text-sm font-semibold">ไม่สามารถโหลดเหรียญตราได้</p>
        <p className="mt-1 text-xs text-[#b3cee9]">
          {getBadgeErrorMessage(error)}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 rounded-lg bg-[#dbbcf5] px-3 py-1.5 text-xs font-semibold text-[#07274d] transition hover:opacity-90"
        >
          ลองใหม่อีกครั้ง
        </button>
      </section>
    );
  }

  const previewBadges = getPreviewBadges(data.badges, 6);

  return (
    <section className="relative isolate overflow-hidden rounded-2xl border border-[#dbbcf5]/20 bg-[#171b4a]/85 p-4 text-[#feffed]">
      <CardArt variant="corners" />
      {/* gap-1 and nowrap: on a 320px screen everything stays on one line. */}
      <div className="flex items-center justify-between gap-1">
        <div className="flex items-baseline gap-2">
          <h2 className="text-base font-bold text-[#feffed]">เหรียญตรา</h2>
          <span className="text-sm font-semibold text-[#dbbcf5]">
            {data.earnedCount}/{data.totalCount}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onShare ? (
            <>
              {/* before: makes the area to tap 44px high, without reaching
                  "ดูทั้งหมด". */}
              <button
                type="button"
                aria-label="แชร์โปรไฟล์"
                onClick={onShare}
                className="border-neon-magenta/65 bg-neon-magenta/25 text-plain-pink-light hover:bg-neon-magenta/40 focus-visible:outline-neon-cyan relative flex items-center gap-1 rounded-full border px-2.25 py-0.5 text-xs font-medium whitespace-nowrap transition before:absolute before:-inset-y-2.75 before:-right-0.75 before:-left-2 focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <Share aria-hidden className="size-3.25" strokeWidth={2.4} />
                แชร์
              </button>
              <span aria-hidden className="h-3 w-px bg-[#b3cee9]/40" />
            </>
          ) : null}

          {onViewAll ? (
            <button
              type="button"
              onClick={onViewAll}
              className="text-xs font-medium whitespace-nowrap text-[#b3cee9] underline-offset-2 transition hover:text-[#feffed] hover:underline"
            >
              ดูทั้งหมด
            </button>
          ) : (
            <Link
              href={viewAllHref}
              className="text-xs font-medium whitespace-nowrap text-[#b3cee9] underline-offset-2 transition hover:text-[#feffed] hover:underline"
            >
              ดูทั้งหมด
            </Link>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-x-2 gap-y-5">
        {previewBadges.map((badge) => (
          <div
            key={badge.id}
            className="flex flex-col items-center text-center"
          >
            <BadgeMedal
              abbreviation={badge.abbreviation}
              badgeImage={badge.badgeImage}
              earned={badge.earned}
              size="md"
            />
            <span
              className={`mt-1.5 max-w-full truncate text-[11px] font-semibold tracking-wide ${
                badge.earned ? "text-[#feffed]" : "text-[#94a3b8]"
              }`}
            >
              {badge.abbreviation}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
