"use client";

import { ChevronLeft, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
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
      <header className="bg-background-400 flex h-14 items-center px-2">
        <Link
          href="/"
          aria-label="กลับหน้าหลัก"
          className="text-plain-cream focus-visible:outline-neon-cyan inline-flex size-12 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 [&_svg]:size-8"
        >
          <ChevronLeft />
        </Link>
      </header>

      <h1 className="font-en-display text-plain-cream mt-8 text-center text-4xl font-bold">
        leader board
      </h1>

      <section
        aria-label="อันดับ Gear ของทุกบ้าน"
        className="border-plain-lavender bg-background-800 mx-5 mt-6 rounded-2xl border-2 px-4 py-4"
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
