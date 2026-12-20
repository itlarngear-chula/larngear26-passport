"use client";

import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import { formatWrapNumber } from "@/components/wrap/theme/wrap-themes";
import type { WrapBadgesSlide } from "@/types/wrap";
import { BODONI_NUMERAL, Glow, Sparkle, Starfield, enter } from "./decor";
import { useCountUp } from "./useCountUp";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";

const RAY_ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

/** Entrance order: each element pops in this many seconds after the slide opens. */
const ENTER = {
  subline: 0.15,
  headline: 0.45,
  rays: 0.8,
  medal: 1.05,
  sparkles: 1.4,
  label: 1.7,
  number: 2.0,
  unit: 2.3,
  card: 2.6,
} as const;

/** 03 · "สุดยอดนักล่าเหรียญ": badges the whole house earned, with a radiant medal. */
export function BadgesSlide({
  slide,
  theme,
  isActive,
  reducedMotion,
}: WrapSlideRenderProps<WrapBadgesSlide>) {
  const count = useCountUp(
    slide.count ?? 0,
    isActive,
    reducedMotion,
    900,
    ENTER.number * 1000,
  );
  const percentAbove = slide.percentAbove;

  return (
    <WrapCanvas
      background={WRAP_COLORS.indigo}
      ariaLabel={`${slide.count ?? 0} badges`}
      reducedMotion={reducedMotion}
    >
      <Glow
        left={40}
        top={150}
        size={320}
        color={WRAP_COLORS.lavender}
        opacity={0.4}
      />
      <Glow
        left={-130}
        top={440}
        size={400}
        color={WRAP_COLORS.royal}
        opacity={0.75}
      />
      <Starfield seed={3} />

      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 74,
          textAlign: "center",
        }}
      >
        <div
          className="wr-pop-up"
          style={{
            fontSize: 15,
            color: WRAP_COLORS.lavender,
            ...enter(ENTER.subline),
          }}
        >
          {slide.subline || "ตลอด 4 วันที่ผ่านมา บ้านเราคือ…"}
        </div>
        <div
          className="wr-pop-up"
          style={{
            fontWeight: 400,
            fontSize: 32,
            lineHeight: 1.45,
            textShadow: "0 0 20px rgba(219,188,245,.6)",
            ...enter(ENTER.headline),
          }}
        >
          {slide.headline || "สุดยอดนักล่าเหรียญ!!!"}
        </div>
      </div>

      {/* Light rays behind the medal */}
      <div
        aria-hidden
        className="wr-pop-up"
        style={{
          position: "absolute",
          left: 51,
          top: 170,
          width: 300,
          height: 300,
          ...enter(ENTER.rays),
        }}
      >
        {RAY_ANGLES.map((angle) => (
          <div
            key={angle}
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: 2,
              height: 150,
              marginLeft: -1,
              marginTop: -150,
              transformOrigin: "50% 100%",
              transform: `rotate(${angle}deg)`,
              background:
                "linear-gradient(to top,rgba(254,255,237,0),rgba(254,255,237,.35))",
            }}
          />
        ))}
      </div>

      {/* Medal: the wrapper pops in, the medal inside keeps floating */}
      <div
        className="wr-pop-up"
        style={{
          position: "absolute",
          left: 101,
          top: 202,
          width: 200,
          height: 236,
          ...enter(ENTER.medal),
        }}
      >
        <svg
          aria-hidden
          className="wr-float"
          width={200}
          height={236}
          viewBox="0 0 100 118"
          style={{
            display: "block",
            filter: "drop-shadow(0 0 30px rgba(219,188,245,.9))",
          }}
        >
          <path
            d="M30 80L22 116L40 106L50 118L50 84Z"
            fill={WRAP_COLORS.pink}
          />
          <path
            d="M70 80L78 116L60 106L50 118L50 84Z"
            fill={WRAP_COLORS.blush}
          />
          <path
            d="M50 2L93 26V74L50 98L7 74V26Z"
            fill={WRAP_COLORS.lavender}
            stroke={WRAP_COLORS.cream}
            strokeWidth={4}
          />
          <path
            d="M50 20C53 42 58 47 80 50C58 53 53 58 50 80C47 58 42 53 20 50C42 47 47 42 50 20Z"
            fill={WRAP_COLORS.cream}
          />
        </svg>
      </div>

      <div className="wr-fade-in" style={enter(ENTER.sparkles)}>
        <Sparkle
          left={66}
          top={214}
          size={18}
          color={WRAP_COLORS.lemon}
          className="wr-blink"
        />
        <Sparkle
          left={322}
          top={250}
          size={14}
          color={WRAP_COLORS.mint}
          className="wr-blink"
          delay={1.1}
        />
        <Sparkle
          left={300}
          top={420}
          size={20}
          color={WRAP_COLORS.blush}
          className="wr-blink"
          delay={2}
        />
      </div>

      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 486,
          textAlign: "center",
        }}
      >
        <div
          className="wr-pop-up"
          style={{
            fontSize: 20,
            color: WRAP_COLORS.lavender,
            lineHeight: 1.5,
            ...enter(ENTER.label),
          }}
        >
          บ้าน{theme.houseName}ได้ไปทั้งหมด
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "baseline",
            gap: 12,
            marginTop: 2,
          }}
        >
          <span
            className="wr-pop-up"
            style={{
              ...enter(ENTER.number),
              ...BODONI_NUMERAL,
              fontSize: 96,
              lineHeight: 1.05,
              textShadow: "0 0 30px rgba(142,253,234,.55)",
            }}
          >
            {formatWrapNumber(count)}
          </span>
          <span
            className="wr-pop-up"
            style={{
              ...enter(ENTER.unit),
              fontWeight: 400,
              fontSize: 34,
              color: WRAP_COLORS.pink,
              textShadow: "0 0 16px rgba(252,172,201,.5)",
            }}
          >
            badges
          </span>
        </div>
      </div>

      {typeof percentAbove === "number" && Number.isFinite(percentAbove) && (
        <div
          className="wr-pop-up"
          style={{
            ...enter(ENTER.card),
            position: "absolute",
            left: 24,
            right: 24,
            top: 650,
            padding: "14px 18px",
            background: "rgba(255,255,255,.08)",
            border: "1px solid rgba(254,255,237,.32)",
            borderRadius: 22,
            backdropFilter: "blur(12px)",
            textAlign: "center",
            fontSize: 17,
            lineHeight: 1.5,
          }}
        >
          เยอะกว่า{" "}
          <span
            style={{
              ...BODONI_NUMERAL,
              fontSize: 28,
              color: WRAP_COLORS.mint,
              textShadow: "0 0 14px rgba(142,253,234,.6)",
            }}
          >
            {Math.round(percentAbove)}%
          </span>{" "}
          ของน้อง ๆ ทั้งค่าย
          <span style={{ whiteSpace: "nowrap" }}>เลยนะ!</span>
        </div>
      )}
    </WrapCanvas>
  );
}
