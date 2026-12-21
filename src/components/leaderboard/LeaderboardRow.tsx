import { cn } from "@/lib/cn";
import type { LeaderboardHouse } from "@/types/leaderboard";
import { HouseLogo } from "./HouseLogo";
import { formatGear } from "./leaderboard-view";

export const OWN_HOUSE_LABEL = "บ้านของคุณ";

/** Replays its glow whenever `changeKey` changes. */
export function ChangeFlash({ changeKey }: { changeKey: string }) {
  return (
    <span
      key={changeKey}
      aria-hidden
      className="leaderboard-flash bg-neon-cyan pointer-events-none absolute inset-0 rounded-xl opacity-0"
    />
  );
}

export function LeaderboardRow({
  house,
  isOwn,
  changed,
}: {
  house: LeaderboardHouse;
  isOwn: boolean;
  changed: boolean;
}) {
  return (
    <li
      className={cn(
        "border-plain-lavender/70 relative flex items-center gap-3 border-t px-3 py-2",
        isOwn && "ring-neon-cyan rounded-xl bg-white/5 ring-2",
      )}
    >
      {changed && <ChangeFlash changeKey={`${house.gear}-${house.rank}`} />}
      <span className="text-plain-cream w-7 shrink-0 text-center text-2xl font-bold tabular-nums">
        {house.rank}
      </span>
      <HouseLogo themeKey={house.themeKey} className="size-11" />
      <span className="min-w-0 flex-1">
        <span className="text-th-h3 text-plain-lavender block truncate">
          บ้าน{house.houseName}
        </span>
        {isOwn && (
          <span className="text-caption text-neon-cyan block">
            {OWN_HOUSE_LABEL}
          </span>
        )}
      </span>
      <span className="text-plain-cream shrink-0 text-xl font-bold tabular-nums">
        {formatGear(house.gear)}
      </span>
    </li>
  );
}
