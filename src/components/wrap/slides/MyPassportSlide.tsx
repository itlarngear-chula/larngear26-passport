/* eslint-disable @next/next/no-img-element */
"use client";

import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapMyPassportSlide } from "@/types/wrap";
import { Glow, Starfield } from "./decor";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";
import { useCountUp } from "./useCountUp";

const INK = "#081738";
const ORANGE = "#ffa54a";
const PEACH = "#ffd8af";
const SKY = "#b3cee9";
const STAMP_LABEL = "#1f2a6a";

const CARD_WIDTH = 354;
const CARD_HEIGHT = 586;
const GRID_TOP = 112;
const ROW_HEIGHT = 76;

/**
 * The camper's own passport, after the house Badges slide. There is no Wrap
 * frame for it in Figma, so it reuses the passport card from the Profile
 * share frame (cream paper, orange frame, 3-column stamp grid with dashed
 * circles for missing stamps) on the Wrap night sky.
 */
export function MyPassportSlide({
  slide,
  theme,
  isActive,
  reducedMotion,
}: WrapSlideRenderProps<WrapMyPassportSlide>) {
  const earned = useCountUp(slide.earnedCount, isActive, reducedMotion);
  const isComplete =
    slide.totalCount > 0 && slide.earnedCount === slide.totalCount;

  return (
    <WrapCanvas
      background={WRAP_COLORS.indigo}
      ariaLabel="พาสปอร์ตของฉัน"
      reducedMotion={reducedMotion}
    >
      <Glow
        left={-130}
        top={440}
        size={400}
        color={WRAP_COLORS.royal}
        opacity={0.75}
      />
      <Starfield seed={5} />
      <p
        className={`pointer-events-none absolute top-[74px] left-[201px] w-[390px] -translate-x-1/2 text-center text-[30px] leading-tight font-semibold text-[#fff3d9] ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
        style={{ animationDelay: "60ms" }}
      >
        ส่วนพาสปอร์ตของเรา
      </p>
      <p
        className={`pointer-events-none absolute top-[116px] left-[201px] w-[390px] -translate-x-1/2 text-center text-[30px] leading-tight font-semibold ${reducedMotion ? "" : "wrap-anim-fade-up"}`}
        style={{ color: theme.accentPrimary, animationDelay: "140ms" }}
      >
        {isComplete ? "สะสมครบทุกแสตมป์!" : "สะสมแสตมป์ไปได้"}
      </p>

      <div
        className={`pointer-events-none absolute top-[184px] left-[24px] overflow-hidden rounded-2xl ${reducedMotion ? "" : "wrap-anim-rise"}`}
        style={{
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          backgroundColor: "#feffed",
          animationDelay: "200ms",
          // Half-circle notches on both edges, as on the Profile share card.
          maskImage:
            "radial-gradient(circle 12px at 0 96px, transparent 11.5px, #000 12px), radial-gradient(circle 12px at 100% 96px, transparent 11.5px, #000 12px)",
          maskComposite: "intersect",
        }}
      >
        <div
          className="absolute rounded-2xl border"
          style={{ inset: "12px 16px", borderColor: ORANGE }}
        />

        {/* Count */}
        <div className="absolute top-[26px] right-[33px] left-[33px] flex items-end justify-between">
          <p
            className="text-[13px] font-semibold tracking-[0.18em]"
            style={{ color: STAMP_LABEL }}
          >
            LARNGEAR
            <br />
            PASSPORT
          </p>
          <p
            className="leading-none font-semibold tabular-nums"
            style={{ color: INK }}
          >
            <span className="text-[52px]">{earned}</span>
            <span className="ml-1 text-[20px] font-semibold">
              / {slide.totalCount} แสตมป์
            </span>
          </p>
        </div>
        <div
          className="absolute top-[95px] right-[33px] left-[33px] border-t-2 border-dashed"
          style={{ borderColor: PEACH }}
        />

        {/* Stamp grid */}
        <ul aria-label={`แสตมป์ ${slide.earnedCount} จาก ${slide.totalCount}`}>
          {slide.stamps.map((stamp, index) => {
            const x = 78.33 + (index % 3) * 98.67;
            const top = GRID_TOP + Math.floor(index / 3) * ROW_HEIGHT;
            return (
              <li
                key={stamp.id}
                className={`absolute flex w-[94px] -translate-x-1/2 flex-col items-center ${reducedMotion || !stamp.earned ? "" : "wrap-anim-pop"}`}
                style={{
                  left: x,
                  top,
                  animationDelay: `${320 + index * 40}ms`,
                }}
                aria-label={`${stamp.abbreviation}: ${stamp.earned ? "ได้แล้ว" : "ยังไม่ได้"}`}
              >
                {stamp.earned ? (
                  <span
                    className="block h-12 w-12 overflow-hidden rounded-full"
                    style={{ backgroundColor: PEACH }}
                  >
                    <img
                      src={stamp.badgeImage ?? "/images/badges/badge-icon.png"}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </span>
                ) : (
                  <span
                    className="block h-12 w-12 rounded-full border-[1.2px] border-dashed"
                    style={{ borderColor: SKY }}
                  />
                )}
                <span
                  className="mt-1 max-w-[94px] truncate text-[11px] leading-tight"
                  style={{ color: stamp.earned ? STAMP_LABEL : SKY }}
                >
                  {stamp.abbreviation}
                </span>
              </li>
            );
          })}
        </ul>

        {/* Paper texture over everything, as on the share card. */}
        <img
          src="/images/profile/share/paper.webp"
          alt=""
          aria-hidden
          className="absolute max-w-none mix-blend-multiply"
          style={{ left: -71, top: -26, width: 472, height: 668.5 }}
        />
      </div>
    </WrapCanvas>
  );
}
