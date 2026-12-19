import { getHouseTheme } from "@/config/house-themes";
import { cn } from "@/lib/cn";
import type { LeaderboardHouse } from "@/types/leaderboard";
import { formatGear } from "./leaderboard-view";

export const OWN_HOUSE_LABEL = "บ้านของคุณ";

/** Theme-colour circle; mascot artwork can replace it later. */
export function HouseDot({
  themeKey,
  className,
}: {
  themeKey: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "border-plain-cream/70 block shrink-0 rounded-full border-2",
        className,
      )}
      style={{ backgroundColor: getHouseTheme(themeKey).tokens.primary }}
    />
  );
}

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
        "border-plain-lavender/60 relative flex items-center gap-4 border-t px-3 py-3",
        isOwn &&
          "ring-neon-cyan rounded-xl border-transparent bg-white/5 ring-2",
      )}
    >
      {changed && <ChangeFlash changeKey={`${house.gear}-${house.rank}`} />}
      <span className="text-th-h2 text-plain-cream w-8 shrink-0 text-center tabular-nums">
        {house.rank}
      </span>
      <HouseDot themeKey={house.themeKey} className="size-11" />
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
      <span className="text-th-h3 text-plain-cream shrink-0 tabular-nums">
        {formatGear(house.gear)}
      </span>
    </li>
  );
}
