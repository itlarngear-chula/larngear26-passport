import { cn } from "@/lib/cn";
import type { LeaderboardHouse } from "@/types/leaderboard";
import { formatGear } from "./leaderboard-view";
import { ChangeFlash, HouseDot, OWN_HOUSE_LABEL } from "./LeaderboardRow";

// Draft frame: 2nd left, 1st centre and tallest, 3rd right. DOM order stays
// 1, 2, 3 for screen readers; `order` sets the visual position.
const PLACES = [
  {
    rank: 1,
    order: "order-2",
    height: "h-[168px]",
    fill: "from-plain-peach via-plain-pink-light to-plain-lavender",
  },
  {
    rank: 2,
    order: "order-1",
    height: "h-[132px]",
    fill: "from-plain-blush to-plain-lavender",
  },
  {
    rank: 3,
    order: "order-3",
    height: "h-[118px]",
    fill: "from-plain-peach to-plain-mint",
  },
] as const;

/** Only rendered when the top three are exactly ranks 1, 2, 3. */
export function LeaderboardPodium({
  podium,
  ownHouseId,
  changedIds,
}: {
  podium: Array<LeaderboardHouse>;
  ownHouseId: string | null;
  changedIds: Set<string>;
}) {
  return (
    <ol className="flex items-end gap-1.5 px-2 pt-4 pb-4">
      {PLACES.map((place) => {
        const house = podium.find((entry) => entry.rank === place.rank);
        if (!house) return null;
        const isOwn = house.houseId === ownHouseId;
        return (
          <li
            key={house.houseId}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center",
              place.order,
            )}
          >
            <HouseDot
              themeKey={house.themeKey}
              className="relative z-10 -mb-6 size-12"
            />
            <div
              className={cn(
                "text-background-800 relative flex w-full flex-col items-center justify-end gap-0.5 rounded-t-2xl bg-gradient-to-br px-1 pt-8 pb-3 text-center",
                place.height,
                place.fill,
                isOwn &&
                  "ring-neon-cyan ring-offset-background-800 ring-2 ring-offset-2",
              )}
            >
              {changedIds.has(house.houseId) && (
                <ChangeFlash changeKey={`${house.gear}-${house.rank}`} />
              )}
              <span className="text-th-h1 leading-none tabular-nums">
                {house.rank}
              </span>
              <span className="text-body-sm w-full truncate font-semibold">
                บ้าน{house.houseName}
              </span>
              <span className="text-body-sm font-bold tabular-nums">
                {formatGear(house.gear)}
              </span>
              {isOwn && (
                <span className="text-caption font-semibold">
                  {OWN_HOUSE_LABEL}
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
