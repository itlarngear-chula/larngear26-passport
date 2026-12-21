import Image from "next/image";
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
    // Figma badge 41x55, scaled up so first place stands out.
    medal: {
      src: "badge-1.svg",
      w: 45,
      h: 60,
      text: "text-[#f5a9d6]",
      fontSize: 14,
    },
    corners: "rounded-t-2xl",
    fill: "from-[#fde9d6] via-plain-pink-light to-[#c7a6ef]",
  },
  {
    position: 1,
    order: "order-1",
    height: "h-[124px]",
    logo: "size-10",
    medal: {
      src: "badge-2.svg",
      w: 35,
      h: 47,
      text: "text-[#b48fe0]",
      fontSize: 13,
    },
    corners: "rounded-t-xl rounded-bl-2xl",
    fill: "from-[#ecc8f2] to-[#a99be8]",
  },
  {
    position: 2,
    order: "order-3",
    height: "h-[104px]",
    logo: "size-7",
    medal: {
      src: "badge-3.svg",
      w: 32,
      h: 43,
      text: "text-[#7cc9a6]",
      fontSize: 13,
    },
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
            <span className="text-th-h3 text-plain-lavender relative z-10 pb-0.5 text-center whitespace-nowrap">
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
              <RankMedal rank={house.rank} medal={place.medal} />
              {isOwn && <span className="sr-only">{OWN_HOUSE_LABEL}</span>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Figma `badge-lavender` medal; the rank sits in the hexagon. */
function RankMedal({
  rank,
  medal,
}: {
  rank: number;
  medal: (typeof PLACES)[number]["medal"];
}) {
  return (
    <span
      role="img"
      aria-label={`อันดับ ${rank}`}
      className="relative mt-auto mb-1.5 shrink-0"
      style={{ width: medal.w, height: medal.h }}
    >
      <Image
        src={`/images/leaderboard/${medal.src}`}
        alt=""
        width={medal.w}
        height={medal.h}
        className="block"
      />
      {/* The hexagon spans 2% to 85% of the badge height; centre the rank on
          it with an SVG baseline so the Thai font's line box cannot shift it. */}
      <svg
        aria-hidden
        viewBox="0 0 40 46"
        className={cn("absolute inset-x-0 top-[2%] h-[83%] w-full", medal.text)}
      >
        <text
          x="20"
          y="23"
          textAnchor="middle"
          dominantBaseline="central"
          fill="currentColor"
          fontWeight="700"
          fontSize={medal.fontSize}
        >
          {rank}
        </text>
      </svg>
    </span>
  );
}
