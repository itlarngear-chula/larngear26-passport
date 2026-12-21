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
    <div className="mx-auto flex w-full max-w-[402px] flex-1 flex-col pb-10">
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

      <h1 className="text-plain-cream mt-6 flex items-center justify-center gap-2 text-[32px] leading-tight font-bold">
        <Image src="/images/board/trophy.svg" alt="" width={34} height={35} />
        Leaderboard
      </h1>

      <div className="relative mx-5 mt-5">
        {/* Figma decorations around the card; purely visual. */}
        <Image
          src="/images/board/decorate-stars.webp"
          alt=""
          width={93}
          height={61}
          className="pointer-events-none absolute -top-7 -left-6 z-10"
        />
        <Image
          src="/images/board/decorate-mascot.webp"
          alt=""
          width={150}
          height={98}
          className="pointer-events-none absolute top-40 -right-16 z-10 max-w-none"
        />
        <Image
          src="/images/board/me-star.png"
          alt=""
          width={70}
          height={52}
          className="pointer-events-none absolute -bottom-6 -left-5 z-10"
        />
        <section
          aria-label="อันดับ Gear ของทุกบ้าน"
          className="border-plain-lavender bg-background-800 relative rounded-md border-2 px-4 pt-5 pb-4"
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
  const layout = getLeaderboardLayout(houses);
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
