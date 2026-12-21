"use client";

import { CardArt } from "@/components/profile/CardArt";
import { useMyBadges } from "@/hooks/useBadges";
import { getBadgeErrorMessage } from "@/types/badges";
import { formatBadgeThaiDate, splitEarnedAndUnearned } from "./badge-format";
import { BadgeMedal } from "./BadgeMedal";

/**
 * Mountable full 18-badge list for the Profile "เหรียญตรา" tab (IT-10-FE-02 / IT-224).
 * Splits badges into "ปลดล็อกแล้ว N" and "ยังไม่ปลดล็อก N" so earned + unearned = 18.
 */
export function BadgeCollection() {
  const { data, isLoading, error, refetch } = useMyBadges();

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="rounded-2xl border border-[#dbbcf5]/20 bg-[#171b4a]/85 p-4">
          <div className="h-5 w-32 animate-pulse rounded bg-white/15" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-white/10" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-4 w-3/4 animate-pulse rounded bg-white/15" />
                  <div className="h-3 w-1/3 animate-pulse rounded bg-white/10" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-rose-400/30 bg-[#171b4a]/85 p-5 text-center text-[#feffed]">
        <p className="text-base font-semibold">
          ไม่สามารถโหลดรายการเหรียญตราได้
        </p>
        <p className="mt-1 text-sm text-[#b3cee9]">
          {getBadgeErrorMessage(error)}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-4 rounded-xl bg-[#dbbcf5] px-4 py-2 text-sm font-semibold text-[#07274d] transition hover:opacity-90"
        >
          ลองใหม่อีกครั้ง
        </button>
      </div>
    );
  }

  const { earned, unearned } = splitEarnedAndUnearned(data.badges);

  return (
    <div className="space-y-4 text-[#feffed]">
      {/* Section 1: ปลดล็อกแล้ว */}
      <section className="relative isolate overflow-hidden rounded-2xl border border-[#dbbcf5]/25 bg-[#171b4a]/90 p-4">
        <CardArt variant="wave" />
        <div className="flex items-baseline gap-2">
          <h2 className="text-base font-bold text-[#feffed]">ปลดล็อกแล้ว</h2>
          <span className="text-sm font-semibold text-[#dbbcf5]">
            {earned.length}
          </span>
        </div>

        {earned.length === 0 ? (
          <p className="mt-3 text-sm text-[#94a3b8]">
            ยังไม่มีเหรียญตราที่ปลดล็อก ลองไปสแกน QR ที่บูธวิชาการกันเลย!
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-white/10">
            {earned.map((badge) => (
              <li
                key={badge.id}
                className="flex items-center gap-4 py-4 first:pt-2 last:pb-2"
              >
                <BadgeMedal
                  abbreviation={badge.abbreviation}
                  badgeImage={badge.badgeImage}
                  earned
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold wrap-anywhere text-[#feffed]">
                    {badge.name} ({badge.abbreviation})
                  </p>
                  <p className="mt-0.5 text-xs text-[#b3cee9]">
                    ได้รับ {formatBadgeThaiDate(badge.earnedAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Section 2: ยังไม่ปลดล็อก */}
      <section className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-[#171b4a]/75 p-4">
        <CardArt variant="corners" />
        <div className="flex items-baseline gap-2">
          <h2 className="text-base font-bold text-[#feffed]">ยังไม่ปลดล็อก</h2>
          <span className="text-sm font-semibold text-[#94a3b8]">
            {unearned.length}
          </span>
        </div>

        {unearned.length === 0 ? (
          <p className="mt-3 text-sm text-[#7ae7b8]">
            ยินดีด้วย! คุณสะสมเหรียญตราครบทุกบูธแล้ว ({data.totalCount}/
            {data.totalCount})
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-white/5">
            {unearned.map((badge) => (
              <li
                key={badge.id}
                className="flex items-center gap-4 py-4 first:pt-2 last:pb-2"
              >
                <BadgeMedal
                  abbreviation={badge.abbreviation}
                  badgeImage={badge.badgeImage}
                  earned={false}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium wrap-anywhere text-[#b3cee9]">
                    {badge.name} ({badge.abbreviation})
                  </p>
                  <p className="mt-0.5 text-xs text-[#94a3b8]">ยังไม่ได้รับ</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
