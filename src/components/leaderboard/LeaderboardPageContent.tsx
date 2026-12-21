"use client";

import { ChevronLeft, RefreshCw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { HomeHeader } from "@/components/home/HomeHeader";
import { Button } from "@/components/ui/Button";
import { fireConfetti } from "@/components/ui/confetti";
import { useLeaderboard } from "@/hooks/useLeaderboard";
import { getApiErrorMessage } from "@/lib/api/request";
import type { LeaderboardHouse } from "@/types/leaderboard";
import {
  getChangedHouseIds,
  getLeaderboardLayout,
  reachedFirstPlace,
} from "./leaderboard-view";
import { LeaderboardPodium } from "./LeaderboardPodium";
import { LeaderboardRow } from "./LeaderboardRow";
import "./leaderboard.css";

const NO_CHANGES = new Set<string>();

/**
 * Houses that changed in the latest refetch (empty on the first load), and a
 * counter that goes up each time the camper's house climbs to rank 1.
 */
function useLeaderboardChanges(
  houses: Array<LeaderboardHouse> | undefined,
  ownHouseId: string | null,
) {
  const [seen, setSeen] = useState<{
    houses?: Array<LeaderboardHouse>;
    changed: Set<string>;
    celebrations: number;
  }>({ changed: NO_CHANGES, celebrations: 0 });
  // TanStack keeps the same array when nothing changed, so this runs once per change.
  if (houses && houses !== seen.houses)
    setSeen({
      houses,
      changed: getChangedHouseIds(seen.houses, houses),
      celebrations:
        seen.celebrations +
        (reachedFirstPlace(seen.houses, houses, ownHouseId) ? 1 : 0),
    });
  return seen;
}

export function LeaderboardPageContent() {
  const { data, isLoading, error, refetch, isFetching } = useLeaderboard();
  const { changed: changedIds, celebrations } = useLeaderboardChanges(
    data?.houses,
    data?.ownHouseId ?? null,
  );
  // Extra beyond IT-238: confetti when the camper's house takes 1st live.
  useEffect(() => {
    if (celebrations > 0) void fireConfetti();
  }, [celebrations]);

  return (
    <div className="mx-auto flex w-full max-w-[402px] flex-1 flex-col pb-6">
      <HomeHeader
        className="mt-0"
        left={
          <Link
            href="/"
            aria-label="กลับหน้าหลัก"
            className="text-plain-cream focus-visible:outline-neon-cyan inline-flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 [&_svg]:size-8"
          >
            <ChevronLeft />
          </Link>
        }
      />

      <h1 className="text-plain-cream mt-3 flex items-center justify-center gap-2 text-[28px] leading-normal font-bold">
        <Image src="/images/board/trophy.svg" alt="" width={28} height={29} />
        Leaderboard
      </h1>

      <div className="relative mt-4 mb-16 px-5">
        <LeaderboardStickers />
        <section
          aria-label="อันดับ Gear ของทุกบ้าน"
          className="border-plain-lavender bg-background-800 relative rounded-[10px] border-2 px-4 pt-5 pb-4"
        >
          {data ? (
            <>
              {error && (
                <p
                  role="status"
                  className="text-body-sm text-plain-peach mb-2 flex items-center justify-between gap-2"
                >
                  อัปเดตไม่สำเร็จ กำลังแสดงข้อมูลล่าสุด
                  <button
                    type="button"
                    onClick={() => void refetch()}
                    disabled={isFetching}
                    className="focus-visible:outline-neon-cyan inline-flex items-center gap-1 underline focus-visible:outline-2"
                  >
                    <RefreshCw aria-hidden className="size-4" />
                    ลองใหม่
                  </button>
                </p>
              )}
              <Ranking
                houses={data.houses}
                ownHouseId={data.ownHouseId}
                changedIds={changedIds}
              />
            </>
          ) : error ? (
            <div
              role="alert"
              className="flex flex-col items-center gap-4 py-10 text-center"
            >
              <p className="text-body text-plain-cream">
                โหลดอันดับไม่สำเร็จ
                <span className="text-body-sm text-plain-lavender block">
                  {getApiErrorMessage(error)}
                </span>
              </p>
              <Button
                size="md"
                variant="navy"
                onClick={() => void refetch()}
                disabled={isFetching}
              >
                ลองใหม่
              </Button>
            </div>
          ) : (
            <LeaderboardSkeleton busy={isLoading} />
          )}
        </section>
      </div>
    </div>
  );
}

function Ranking({
  houses,
  ownHouseId,
  changedIds,
}: {
  houses: Array<LeaderboardHouse>;
  ownHouseId: string | null;
  changedIds: Set<string>;
}) {
  // Figma numbers the houses 1 to 8 by position, so tied houses do not
  // repeat a number. The API order already breaks ties by name.
  const layout = getLeaderboardLayout(
    houses.map((house, index) => ({ ...house, rank: index + 1 })),
  );
  return (
    <>
      {layout.kind === "podium" && (
        <LeaderboardPodium
          podium={layout.podium}
          ownHouseId={ownHouseId}
          changedIds={changedIds}
        />
      )}
      <ol className="flex flex-col">
        {layout.rest.map((house) => (
          <LeaderboardRow
            key={house.houseId}
            house={house}
            isOwn={house.houseId === ownHouseId}
            changed={changedIds.has(house.houseId)}
          />
        ))}
      </ol>
    </>
  );
}

function LeaderboardSkeleton({ busy }: { busy: boolean }) {
  return (
    <div
      aria-busy={busy}
      aria-label="กำลังโหลดอันดับ"
      className="flex flex-col gap-3 py-2"
    >
      {Array.from({ length: 8 }, (_, index) => (
        <div
          key={index}
          className="bg-plain-lavender/15 h-14 animate-pulse rounded-xl motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

// Figma frame 1261:1257. Each sticker is a crop of a larger sheet, as in
// Figma: a box at the frame's x, placed against the card's top or bottom edge,
// showing the sheet at this size and offset (percent of the box).
type Sticker = {
  sheet: string;
  box: { left: number; top?: number; bottom?: number; w: number; h: number };
  crop: { left: number; top: number; w: number; h: number };
};

const STICKERS: Array<Sticker> = [
  {
    sheet: "sheet-stars.png",
    box: { left: 297, top: -204, w: 223, h: 296 },
    crop: { left: -160.56, top: 0, w: 260.59, h: 263.18 },
  },
  {
    sheet: "sheet-stars.png",
    box: { left: 300, top: -136, w: 115, h: 204 },
    crop: { left: -405.26, top: 0, w: 505.31, h: 381.86 },
  },
  {
    sheet: "sheet-stars.png",
    box: { left: -131, top: -83, w: 327, h: 275 },
    crop: { left: -0.02, top: 0, w: 177.71, h: 283.27 },
  },
  {
    sheet: "sheet-star-creatures.png",
    box: { left: -38, top: -37, w: 142, h: 137 },
    crop: { left: -238.52, top: -125.18, w: 450.83, h: 627.05 },
  },
  {
    sheet: "sheet-star-creatures.png",
    box: { left: 304, top: 125, w: 177, h: 139 },
    crop: { left: -27.51, top: -270.14, w: 361.68, h: 618.03 },
  },
  {
    sheet: "sheet-stars.png",
    box: { left: -24, bottom: -56, w: 195, h: 175 },
    crop: { left: -213.87, top: -158.29, w: 298, h: 445.14 },
  },
  {
    sheet: "sheet-crab.png",
    box: { left: 192, bottom: -37, w: 91, h: 68 },
    crop: { left: -12.38, top: -215.77, w: 443.65, h: 797.1 },
  },
  {
    sheet: "sheet-lion.png",
    box: { left: 271, bottom: -72, w: 162, h: 180 },
    crop: { left: -120.3, top: -205.08, w: 269.36, h: 325.59 },
  },
];

function LeaderboardStickers() {
  return STICKERS.map(({ sheet, box, crop }, index) => (
    <span
      key={index}
      aria-hidden
      className="pointer-events-none absolute z-10 overflow-hidden"
      style={{
        left: box.left,
        top: box.top,
        bottom: box.bottom,
        width: box.w,
        height: box.h,
      }}
    >
      <Image
        src={`/images/leaderboard/${sheet}`}
        alt=""
        width={1433}
        height={1921}
        sizes={`${Math.round((box.w * crop.w) / 100)}px`}
        className="absolute max-w-none"
        style={{
          left: `${crop.left}%`,
          top: `${crop.top}%`,
          width: `${crop.w}%`,
          height: `${crop.h}%`,
        }}
      />
    </span>
  ));
}
