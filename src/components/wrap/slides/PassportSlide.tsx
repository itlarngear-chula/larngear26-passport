/* eslint-disable @next/next/no-img-element */
"use client";

import type { CSSProperties } from "react";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapMyPassportSlide } from "@/types/wrap";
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

const DEFAULT_STAMP_IMAGE = "/images/wrap/v2/stamp.png";
const PAGE_TEXTURE =
  "repeating-radial-gradient(circle at 50% 120%,rgba(63,63,149,.06) 0 1px,transparent 1px 9px)";

/** Sparkles around the passport: [left, top, size, color, delay]. */
const SPARKLES: ReadonlyArray<
  readonly [number, number, number, string, number]
> = [
  [356, 84, 20, WRAP_COLORS.lemon, 0],
  [16, 86, 20, WRAP_COLORS.pink, 0.4],
  [372, 196, 14, WRAP_COLORS.cream, 1.3],
  [6, 206, 22, WRAP_COLORS.lemon, 0.9],
  [378, 476, 18, WRAP_COLORS.mint, 2.0],
  [20, 512, 12, WRAP_COLORS.lavender, 1.6],
  [86, 588, 20, WRAP_COLORS.pink, 0.2],
  [314, 566, 16, WRAP_COLORS.lemon, 1.1],
  [336, 660, 12, WRAP_COLORS.cream, 2.3],
  [196, 772, 12, WRAP_COLORS.lavender, 0.7],
];

const pageCorner: CSSProperties = {
  position: "absolute",
  fontSize: 9,
  letterSpacing: ".12em",
  color: WRAP_COLORS.royal,
};

/**
 * 04 · "My Passport": the passport book opens to show the camper's own
 * stamps. The /wrap page builds this slide from GET /api/badges/me.
 */
export function PassportSlide({
  slide,
  reducedMotion,
}: WrapSlideRenderProps<WrapMyPassportSlide>) {
  const stamps = slide.stamps;
  const total = slide.totalCount;
  const earned = slide.earnedCount;
  const remaining = total - earned;

  return (
    <WrapCanvas
      background={WRAP_COLORS.midnight}
      ariaLabel={`Passport ${earned}/${total}`}
      reducedMotion={reducedMotion}
    >
      <Glow
        left={-80}
        top={-60}
        size={440}
        color={WRAP_COLORS.royal}
        opacity={0.85}
      />
      <Glow
        left={170}
        top={480}
        size={300}
        color={WRAP_COLORS.pink}
        opacity={0.25}
      />
      <Starfield seed={4} />
      <Reveal delay={0.3} fadeOnly>
        {SPARKLES.map(([left, top, size, color, delay]) => (
          <Sparkle
            key={`${left}-${top}`}
            left={left}
            top={top}
            size={size}
            color={color}
            glow={size / 2}
            className="wr-sparkle"
            delay={delay}
          />
        ))}
      </Reveal>

      <div
        className="wr-pop-up"
        style={{
          ...enter(0.15),
          position: "absolute",
          left: 24,
          right: 24,
          top: 92,
          textAlign: "center",
          fontFamily: WRAP_FONT.bodoni,
          fontStyle: "italic",
          fontWeight: 500,
          fontSize: 58,
          lineHeight: 1.15,
          letterSpacing: "-.005em",
          textShadow: "0 0 22px rgba(219,188,245,.75)",
        }}
      >
        My Passport
      </div>

      {/* Passport book */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: 14,
          right: 14,
          top: 222,
          height: 274,
        }}
      >
        <div
          className="wr-passport-frame"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 16,
            background: "#1F2A6A",
            border: "1.5px solid rgba(249,235,76,.45)",
            boxShadow:
              "0 20px 44px rgba(0,0,0,.5),0 0 30px rgba(219,188,245,.25)",
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 8,
            display: "flex",
            perspective: 1100,
          }}
        >
          {/* Left page, which starts as the closed cover and flips open */}
          <div
            className="wr-passport-flip"
            style={{
              flex: 1,
              position: "relative",
              zIndex: 2,
              transformOrigin: "100% 50%",
              transformStyle: "preserve-3d",
            }}
          >
            <div
              style={{
                position: "absolute",
                inset: 0,
                backfaceVisibility: "hidden",
                borderRadius: "9px 0 0 9px",
                background: `${PAGE_TEXTURE},linear-gradient(90deg,#F4ECFB 0%,#FBF7FF 78%,#E4D7F4 100%)`,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 12,
                  top: 7,
                  fontFamily: WRAP_FONT.bodoni,
                  fontStyle: "italic",
                  fontSize: 11,
                  letterSpacing: ".28em",
                  color: WRAP_COLORS.royal,
                }}
              >
                PASSPORT
              </div>
              <div style={{ ...pageCorner, left: 12, bottom: 6 }}>01</div>
            </div>
            <div
              style={{
                position: "absolute",
                inset: 0,
                transform: "rotateY(180deg)",
                backfaceVisibility: "hidden",
                borderRadius: "0 9px 9px 0",
                background:
                  "radial-gradient(circle at 50% 40%,#2B3785 0%,#1F2A6A 70%)",
                border: "1.5px solid rgba(249,235,76,.55)",
                boxSizing: "border-box",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              <InlineSparkle
                size={46}
                color="#F3D97A"
                style={{ filter: "drop-shadow(0 0 10px rgba(249,235,76,.6))" }}
              />
              <div
                style={{
                  fontFamily: WRAP_FONT.bodoni,
                  fontStyle: "italic",
                  fontSize: 13,
                  letterSpacing: ".3em",
                  color: "#F3D97A",
                }}
              >
                PASSPORT
              </div>
              <div
                style={{
                  fontSize: 11,
                  letterSpacing: ".14em",
                  color: "rgba(243,217,122,.85)",
                }}
              >
                ลานเกียร์ · 26
              </div>
            </div>
          </div>
          <div
            style={{ width: 0, borderLeft: "2px dashed rgba(63,63,149,.28)" }}
          />
          <div
            style={{
              flex: 1,
              position: "relative",
              borderRadius: "0 9px 9px 0",
              background: `${PAGE_TEXTURE},linear-gradient(270deg,#F4ECFB 0%,#FBF7FF 78%,#E4D7F4 100%)`,
            }}
          >
            <div
              style={{
                position: "absolute",
                right: 12,
                top: 6,
                fontSize: 11,
                letterSpacing: ".16em",
                color: WRAP_COLORS.royal,
              }}
            >
              ลานเกียร์ · 26
            </div>
            <div style={{ ...pageCorner, right: 12, bottom: 6 }}>02</div>
          </div>
        </div>
      </div>

      {/* Stamps */}
      <ul
        aria-label="แสตมป์ในพาสปอร์ต"
        style={{
          position: "absolute",
          left: 28,
          right: 28,
          top: 264,
          margin: 0,
          padding: 0,
          listStyle: "none",
          display: "grid",
          gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
          gap: "12px 6px",
        }}
      >
        {stamps.slice(0, 18).map((stamp, index) => (
          <li
            key={`${stamp.id}-${index}`}
            className="wr-pop"
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              animationDelay: `${(1.6 + index * 0.05).toFixed(2)}s`,
            }}
          >
            {stamp.earned ? (
              <img
                src={stamp.badgeImage || DEFAULT_STAMP_IMAGE}
                alt=""
                width={46}
                height={46}
                style={{
                  display: "block",
                  width: 46,
                  height: 46,
                  borderRadius: "50%",
                  border: `2px solid ${WRAP_COLORS.cream}`,
                  boxSizing: "border-box",
                  objectFit: "cover",
                  boxShadow: "0 2px 8px rgba(63,63,149,.28)",
                }}
              />
            ) : (
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: "50%",
                  border: "2px dashed rgba(63,63,149,.35)",
                  boxSizing: "border-box",
                  background: "rgba(63,63,149,.04)",
                }}
              />
            )}
            <div
              style={{
                fontSize: 9,
                lineHeight: "11px",
                fontWeight: stamp.earned ? 500 : 400,
                color: stamp.earned ? WRAP_COLORS.navy : "rgba(63,63,149,.5)",
                whiteSpace: "nowrap",
              }}
            >
              {stamp.abbreviation}
              <span className="sr-only">
                {stamp.earned ? " (ได้แล้ว)" : " (ยังไม่ได้)"}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div
        className="wr-pop-up"
        style={{
          ...enter(2.6),
          ...BODONI_NUMERAL,
          position: "absolute",
          left: 24,
          right: 24,
          top: 568,
          textAlign: "center",
          fontSize: 72,
          lineHeight: 1.1,
          textShadow: "0 0 24px rgba(252,172,201,.55)",
        }}
      >
        {earned}
        <span style={{ fontSize: 34, color: WRAP_COLORS.lavender }}>
          /{total}
        </span>
      </div>

      <div
        className="wr-pop-up"
        style={{
          ...enter(2.9),
          position: "absolute",
          left: 24,
          right: 24,
          top: 672,
          textAlign: "center",
          fontSize: 15,
          color: WRAP_COLORS.lavender,
        }}
      >
        {remaining > 0 ? (
          <>
            อีกแค่{" "}
            <span style={{ color: WRAP_COLORS.cream, fontWeight: 500 }}>
              {remaining} เหรียญ
            </span>{" "}
            ก็จะครบเล่มแล้ว
          </>
        ) : (
          <span style={{ color: WRAP_COLORS.cream, fontWeight: 500 }}>
            สะสมครบทั้งเล่มแล้ว!
          </span>
        )}
      </div>
    </WrapCanvas>
  );
}
