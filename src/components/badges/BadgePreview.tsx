"use client";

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
}

/**
 * Mountable 6-badge preview card for the Profile "หลัก" tab (IT-10-FE-02 / IT-224).
 */
export function BadgePreview({
  onViewAll,
  viewAllHref = "/profile?tab=badges",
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
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 className="text-base font-bold text-[#feffed]">เหรียญตรา</h2>
          <span className="text-sm font-semibold text-[#dbbcf5]">
            {data.earnedCount}/{data.totalCount}
          </span>
        </div>

        {onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-medium text-[#b3cee9] underline-offset-2 transition hover:text-[#feffed] hover:underline"
          >
            ดูทั้งหมด
          </button>
        ) : (
          <Link
            href={viewAllHref}
            className="text-xs font-medium text-[#b3cee9] underline-offset-2 transition hover:text-[#feffed] hover:underline"
          >
            ดูทั้งหมด
          </Link>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-x-3 gap-y-4">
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
              className={`mt-1.5 max-w-full truncate text-[11px] font-semibold tracking-wide uppercase ${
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
