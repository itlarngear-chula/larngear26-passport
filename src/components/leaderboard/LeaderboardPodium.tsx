import { cn } from "@/lib/cn";
import type { LeaderboardHouse } from "@/types/leaderboard";
import { HouseLogo } from "./HouseLogo";
import { formatGear } from "./leaderboard-view";
import { ChangeFlash, OWN_HOUSE_LABEL } from "./LeaderboardRow";

// Figma leaderboard: 2nd left, 1st centre and tallest, 3rd right, by position
// in the ranking. DOM order stays 1, 2, 3 for screen readers; `order` sets
// the visual position.
const PLACES = [
  {
    position: 0,
    order: "order-2",
    height: "h-[154px]",
    logo: "size-[52px]",
    medal: "h-[60px] w-[52px]",
    corners: "rounded-t-2xl",
    fill: "from-[#fde9d6] via-plain-pink-light to-[#c7a6ef]",
  },
  {
    position: 1,
    order: "order-1",
    height: "h-[124px]",
    logo: "size-10",
    medal: "h-11 w-[38px]",
    corners: "rounded-t-xl rounded-bl-2xl",
    fill: "from-[#ecc8f2] to-[#a99be8]",
  },
  {
    position: 2,
    order: "order-3",
    height: "h-[104px]",
    logo: "size-7",
    medal: "h-10 w-[35px]",
    corners: "rounded-t-xl rounded-br-2xl",
    fill: "from-[#fbf3b5] to-[#8eeaa0]",
  },
] as const;

/** The first three houses of the ranking, in order. */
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
    <ol className="flex items-end justify-center gap-1 pb-4">
      {PLACES.map((place) => {
        const house = podium[place.position];
        if (!house) return null;
        const isOwn = house.houseId === ownHouseId;
        return (
          <li
            key={house.houseId}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center",
              place.position === 0 ? "max-w-24" : "max-w-22",
              place.order,
            )}
          >
            <span className="text-th-h3 text-plain-lavender pb-0.5 text-center whitespace-nowrap">
              บ้าน{house.houseName}
            </span>
            <div
              className={cn(
                "relative flex w-full flex-col items-center gap-0.5 bg-gradient-to-b px-1 pt-1.5",
                place.height,
                place.corners,
                place.fill,
              )}
            >
              {changedIds.has(house.houseId) && (
                <ChangeFlash changeKey={`${house.gear}-${house.rank}`} />
              )}
              <HouseLogo themeKey={house.themeKey} className={place.logo} />
              <span className="text-plain-cream text-xl leading-none font-bold tabular-nums [text-shadow:0_1px_3px_rgb(8_23_56/0.45)]">
                {formatGear(house.gear)}
              </span>
              <RankMedal rank={house.rank} className={place.medal} />
              {isOwn && <span className="sr-only">{OWN_HOUSE_LABEL}</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Figma hexagon medal with a ribbon; the rank sits in the middle. */
function RankMedal({ rank, className }: { rank: number; className: string }) {
  return (
    <svg
      viewBox="0 0 40 46"
      className={cn(
        "text-plain-cream mt-auto mb-1.5 shrink-0 drop-shadow-[0_1px_2px_rgb(8_23_56/0.25)]",
        className,
      )}
      role="img"
      aria-label={`อันดับ ${rank}`}
    >
      <path d="M12 30 8 44l6-3 4 5 2-14z" fill="currentColor" opacity="0.6" />
      <path d="M28 30l4 14-6-3-4 5-2-14z" fill="currentColor" opacity="0.6" />
      <path
        d="M20 2 36 11v18l-16 9-16-9V11z"
        fill="currentColor"
        fillOpacity="0.25"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path
        d="M20 9.5 23 17l7.5 3-7.5 3-3 7.5-3-7.5-7.5-3 7.5-3z"
        fill="currentColor"
        opacity="0.55"
      />
      <text
        x="20"
        y="24.5"
        textAnchor="middle"
        fontSize="14"
        fontWeight="700"
        fill="#9a6fc0"
      >
        {rank}
      </text>
    </svg>
  );
}
