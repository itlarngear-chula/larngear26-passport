"use client";

import type { CSSProperties } from "react";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import { HouseLogo } from "@/components/leaderboard/HouseLogo";
import { formatWrapNumber } from "@/components/wrap/theme/wrap-themes";
import { HOUSE_THEME_KEYS } from "@/config/house-themes";
import type { WrapLeaderboardEntry, WrapLeaderboardSlide } from "@/types/wrap";
import {
  BODONI_NUMERAL,
  Glow,
  InlineSparkle,
  Reveal,
  Sparkle,
  Starfield,
  enter,
} from "./decor";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";
import { WRAP_FONT } from "./wrap-fonts";

interface RankedEntry extends WrapLeaderboardEntry {
  rank: number;
}

/** Highest points first; equal points share a rank (1, 2, 2, 4…). */
export function rankLeaderboard(
  entries: ReadonlyArray<WrapLeaderboardEntry>,
): Array<RankedEntry> {
  const sorted = [...entries].sort((a, b) => b.points - a.points);
  return sorted.map((entry, index) => {
    const firstEqual = sorted.findIndex(
      (other) => other.points === entry.points,
    );
    return { ...entry, rank: (firstEqual === -1 ? index : firstEqual) + 1 };
  });
}

/** Podium entrance: 3rd place first, then 2nd, then the winner. */
const PODIUM_DELAY = [1.1, 0.8, 0.5] as const;

/** Podium columns, left to right: 2nd, 1st, 3rd. */
const PODIUM_SLOTS = [
  { place: 1, left: 37, top: 236, height: 170, avatar: 46, score: 21 },
  { place: 0, left: 149, top: 200, height: 206, avatar: 56, score: 24 },
  { place: 2, left: 261, top: 262, height: 144, avatar: 46, score: 21 },
] as const;

/** The house picture in a ring, like the live leaderboard; a sparkle without one. */
function HouseAvatar({
  size,
  ring,
  themeKey,
}: {
  size: number;
  ring: string;
  themeKey?: string | null;
}) {
  if (
    themeKey &&
    (HOUSE_THEME_KEYS as ReadonlyArray<string>).includes(themeKey)
  ) {
    return (
      <div
        aria-hidden
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          border: `2px solid ${ring}`,
          boxSizing: "border-box",
          overflow: "hidden",
          flex: "none",
        }}
      >
        <HouseLogo themeKey={themeKey} className="size-full" />
      </div>
    );
  }
  return (
    <div
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: "radial-gradient(circle at 35% 30%,#5A5AB8,#3F3F95)",
        border: `2px solid ${ring}`,
        boxSizing: "border-box",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flex: "none",
      }}
    >
      <InlineSparkle size={Math.round(size * 0.45)} color={WRAP_COLORS.cream} />
    </div>
  );
}

function RankHexagon({ rank, color }: { rank: number; color: string }) {
  return (
    <svg aria-hidden width={34} height={38} viewBox="0 0 100 112">
      <path
        d="M50 4L92 28V84L50 108L8 84V28Z"
        fill="none"
        stroke={color}
        strokeWidth={6}
      />
      <text
        x="50"
        y="72"
        textAnchor="middle"
        fontFamily="var(--font-wrap-bodoni), serif"
        fontWeight={900}
        fontSize={46}
        fill={color}
      >
        {rank}
      </text>
    </svg>
  );
}

const ROW_NAME: CSSProperties = {
  flex: 1,
  fontSize: 18,
  fontWeight: 400,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

/** 06 · Leaderboard: top-3 podium plus the rest of the houses. */
export function LeaderboardSlide({
  slide,
  reducedMotion,
}: WrapSlideRenderProps<WrapLeaderboardSlide>) {
  const ranked = rankLeaderboard(slide.entries);
  const podium = ranked.slice(0, 3);
  const rest = ranked.slice(3, 8);

  return (
    <WrapCanvas
      background={WRAP_COLORS.indigo}
      ariaLabel="Leaderboard"
      reducedMotion={reducedMotion}
    >
      <Glow
        left={-60}
        top={90}
        size={460}
        color={WRAP_COLORS.royal}
        opacity={0.75}
      />
      <Glow
        left={110}
        top={170}
        size={200}
        color={WRAP_COLORS.butter}
        opacity={0.14}
      />
      <Starfield seed={6} />
      <Sparkle
        left={30}
        top={130}
        size={14}
        color={WRAP_COLORS.lemon}
        className="wr-blink"
      />
      <Sparkle
        left={356}
        top={120}
        size={18}
        color={WRAP_COLORS.blush}
        className="wr-blink"
        delay={0.8}
      />
      <Sparkle
        left={366}
        top={760}
        size={14}
        color={WRAP_COLORS.mint}
        className="wr-blink"
        delay={1.6}
      />
      <Sparkle
        left={24}
        top={776}
        size={12}
        color={WRAP_COLORS.cream}
        className="wr-blink"
        delay={2.2}
      />
      <Sparkle
        left={200}
        top={796}
        size={10}
        color={WRAP_COLORS.lavender}
        className="wr-blink"
        delay={1.1}
      />

      <h2
        className="wr-pop-up"
        style={{
          ...enter(0.15),
          position: "absolute",
          left: 24,
          right: 24,
          // Clear of the close button, which sits over the top-right corner.
          top: 74,
          margin: 0,
          textAlign: "center",
          fontFamily: WRAP_FONT.bodoni,
          fontStyle: "italic",
          fontWeight: 500,
          fontSize: 44,
          lineHeight: 1.15,
          textShadow: "0 0 22px rgba(219,188,245,.75)",
        }}
      >
        {slide.title || "Leaderboard"}
      </h2>

      {PODIUM_SLOTS.map((slot) => {
        const entry = podium[slot.place];
        if (!entry) return null;
        const mine = Boolean(entry.isMine);
        const labelTop = slot.top - (mine ? 56 : 34);
        const rankColor = mine ? WRAP_COLORS.navy : "rgba(41,45,96,.55)";
        return (
          <Reveal key={entry.houseId} delay={PODIUM_DELAY[slot.place]}>
            <div
              style={{
                position: "absolute",
                left: slot.left - 12,
                width: 128,
                top: labelTop,
                textAlign: "center",
                lineHeight: 1.3,
              }}
            >
              {mine && (
                <div
                  style={{
                    display: "inline-block",
                    marginBottom: 2,
                    padding: "1px 10px",
                    borderRadius: 999,
                    background: WRAP_COLORS.butter,
                    color: WRAP_COLORS.navy,
                    fontSize: 12,
                    fontWeight: 500,
                  }}
                >
                  บ้านเรา
                </div>
              )}
              <div
                style={{
                  fontSize: 17,
                  fontWeight: mine ? 500 : 400,
                  color: mine ? WRAP_COLORS.butter : WRAP_COLORS.lavender,
                  whiteSpace: "nowrap",
                  textShadow: mine
                    ? "0 0 12px rgba(255,235,163,.6)"
                    : undefined,
                }}
              >
                บ้าน{entry.houseName}
              </div>
            </div>
            <div
              style={{
                position: "absolute",
                left: slot.left,
                top: slot.top,
                width: 104,
                height: slot.height,
                borderRadius: "18px 18px 10px 10px",
                background: mine
                  ? "linear-gradient(165deg,#FFFAE6,#FFEBA3)"
                  : "linear-gradient(160deg,#E9DDFB,#B9A1ED)",
                boxShadow: mine
                  ? "0 0 0 3px rgba(255,235,163,.55),0 0 34px rgba(255,235,163,.55)"
                  : undefined,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                paddingTop: 12,
                boxSizing: "border-box",
                gap: 4,
              }}
            >
              <HouseAvatar
                size={slot.avatar}
                ring={WRAP_COLORS.cream}
                themeKey={entry.themeKey}
              />
              <div
                style={{
                  fontWeight: 500,
                  fontSize: slot.score,
                  lineHeight: 1.3,
                  color: WRAP_COLORS.navy,
                }}
              >
                {formatWrapNumber(entry.points)}
              </div>
              <RankHexagon rank={entry.rank} color={rankColor} />
            </div>
          </Reveal>
        );
      })}

      <div
        aria-hidden
        className="wr-fade-in"
        style={{
          ...enter(1.4),
          position: "absolute",
          left: 34,
          right: 34,
          top: 418,
          height: 1.5,
          background: "rgba(219,188,245,.6)",
        }}
      />

      <ol style={{ margin: 0, padding: 0, listStyle: "none" }}>
        {rest.map((entry, index) => {
          const mine = Boolean(entry.isMine);
          return (
            <li
              key={entry.houseId}
              className="wr-rise-in"
              style={{
                ...enter(1.55 + index * 0.15),
                position: "absolute",
                left: 34,
                right: 34,
                top: 430 + index * 62,
                height: 60,
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "0 10px",
                boxSizing: "border-box",
                borderBottom:
                  index < rest.length - 1
                    ? "1px solid rgba(219,188,245,.3)"
                    : undefined,
                borderRadius: mine ? 14 : undefined,
                background: mine ? "rgba(255,235,163,.14)" : undefined,
              }}
            >
              <div
                style={{
                  ...BODONI_NUMERAL,
                  width: 24,
                  textAlign: "center",
                  fontSize: 26,
                }}
              >
                {entry.rank}
              </div>
              <HouseAvatar
                size={40}
                ring="rgba(254,255,237,.7)"
                themeKey={entry.themeKey}
              />
              <div
                style={{
                  ...ROW_NAME,
                  color: mine ? WRAP_COLORS.butter : WRAP_COLORS.lavender,
                  fontWeight: mine ? 500 : 400,
                }}
              >
                บ้าน{entry.houseName}
                {mine && (
                  <span style={{ marginLeft: 8, fontSize: 12 }}>· บ้านเรา</span>
                )}
              </div>
              <div style={{ fontSize: 18, fontWeight: 500 }}>
                {formatWrapNumber(entry.points)}
              </div>
            </li>
          );
        })}
      </ol>
    </WrapCanvas>
  );
}
