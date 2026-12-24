/* eslint-disable @next/next/no-img-element */
"use client";

import type { CSSProperties } from "react";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapClosingSlide } from "@/types/wrap";
import { Glow, InlineSparkle, Sparkle, Starfield, splitLines } from "./decor";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";
import { WRAP_FONT } from "./wrap-fonts";

const SPARKLE_PATH =
  "M50 0C54 34 66 46 100 50C66 54 54 66 50 100C46 66 34 54 0 50C34 46 46 34 50 0Z";
const CONSTELLATION_LINE = "M20 140L70 90L120 120L170 40L220 100L270 60L320 20";
const CONSTELLATION_STARS: ReadonlyArray<readonly [number, number]> = [
  [12, 132],
  [62, 82],
  [112, 112],
  [162, 32],
  [212, 92],
  [262, 52],
  [312, 12],
];

/** Shooting stars: [left, top, length, delay, duration]. */
const METEORS: ReadonlyArray<
  readonly [number, number, number, number, number]
> = [
  [380, 60, 130, 1.2, 6],
  [260, 26, 170, 2.2, 8],
  [330, 150, 110, 3.3, 6],
  [410, 330, 140, 5, 7],
];

/** Firework bursts: [left, top, radius, delay]. */
const BURSTS: ReadonlyArray<readonly [number, number, number, number]> = [
  [351, 220, 64, 2.4],
  [201, 240, 52, 3.6],
  [51, 340, 58, 4.6],
];
const BURST_COLORS = [
  WRAP_COLORS.cream,
  WRAP_COLORS.lemon,
  WRAP_COLORS.blush,
  WRAP_COLORS.mint,
  WRAP_COLORS.lavender,
];

const pillBase: CSSProperties = {
  padding: "11px 22px",
  borderRadius: 999,
  fontSize: 15,
  fontWeight: 400,
  fontFamily: "inherit",
  cursor: "pointer",
};

/** The little cards on the button: [left, tilt, delay, background]. */
const MINI_CARDS: ReadonlyArray<readonly [number, number, number, string]> = [
  [0, -16, 0, "linear-gradient(160deg,#8E7BE0,#3F3F95)"],
  [24, 16, 0.3, "linear-gradient(160deg,#8EFDEA,#6FA8E8)"],
  [12, 0, 0.15, "linear-gradient(160deg,#292D60,#081738)"],
];

/**
 * The main action of the slide: a bright button on the pale planet, with a
 * fan of little cards, a halo that spreads out and a shine that runs across.
 * The effects only move and fade, which stays smooth on phones.
 */
function KeepsakeButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="wr-pop-in" style={{ marginTop: 20 }}>
      <div
        className="wr-cta-breathe"
        style={{ position: "relative", width: 316, margin: "0 auto" }}
      >
        {[0, 1.3].map((delay) => (
          <span
            key={delay}
            aria-hidden
            className="wr-cta-halo"
            style={{ animationDelay: `${3.6 + delay}s` }}
          />
        ))}
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onClick();
          }}
          className="transition-transform focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#07274D] active:scale-95"
          style={{
            position: "relative",
            width: "100%",
            height: 66,
            padding: "0 18px 0 20px",
            borderRadius: 999,
            border: "2px solid #FFFFFF",
            background:
              "linear-gradient(100deg,#FFF3A6 0%,#F9EB4C 34%,#FFC1D8 78%,#FCACC9 100%)",
            color: WRAP_COLORS.ink,
            fontFamily: "inherit",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 14,
            textAlign: "left",
            boxShadow:
              "0 10px 26px rgba(63,63,149,.45),0 0 22px rgba(249,235,76,.55)",
          }}
        >
          <span aria-hidden className="wr-cta-shine" />
          <span
            aria-hidden
            style={{
              position: "relative",
              width: 54,
              height: 46,
              flexShrink: 0,
              marginTop: -14,
            }}
          >
            {MINI_CARDS.map(([left, tilt, delay, background]) => (
              <span
                key={left}
                style={{
                  position: "absolute",
                  left,
                  top: tilt === 0 ? 0 : 5,
                  transform: `rotate(${tilt}deg)`,
                }}
              >
                <span
                  className="wr-cta-card"
                  style={{
                    width: 30,
                    height: 46,
                    borderRadius: 5,
                    border: "1.5px solid #FFFFFF",
                    boxSizing: "border-box",
                    background,
                    boxShadow: "0 3px 8px rgba(7,39,77,.35)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    animationDelay: `${3.6 + delay}s`,
                  }}
                >
                  <InlineSparkle size={14} color={WRAP_COLORS.lemon} />
                </span>
              </span>
            ))}
          </span>
          <span style={{ flex: 1, position: "relative", lineHeight: 1.3 }}>
            <span style={{ display: "block", fontSize: 18, fontWeight: 600 }}>
              เก็บการ์ด Wrap ไว้แชร์
            </span>
            <span style={{ display: "block", fontSize: 13, fontWeight: 400 }}>
              มีให้เลือก 3 แบบ ลงสตอรี่ได้เลย
            </span>
          </span>
          <svg
            aria-hidden
            className="wr-cta-arrow"
            width={20}
            height={20}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <Sparkle
          left={296}
          top={-10}
          size={20}
          color="#FFFFFF"
          glow={8}
          delay={0.4}
        />
        <Sparkle
          left={-6}
          top={48}
          size={16}
          color="#FFFFFF"
          glow={8}
          delay={1.3}
        />
      </div>
    </div>
  );
}

/** 14 · Closing: "จากดาวคนละดวง สู่กลุ่มดาวเดียวกัน", with replay and home. */
export function ClosingSlide({
  slide,
  reducedMotion,
  onNext,
  onReplay,
  onClose,
}: WrapSlideRenderProps<WrapClosingSlide>) {
  const message = splitLines(slide.message, [
    "ขอบคุณที่มาเป็นส่วนหนึ่ง",
    "ของเรื่องราวของเรา",
  ]);

  return (
    <WrapCanvas
      background={WRAP_COLORS.navy}
      ariaLabel="ปิดท้าย"
      reducedMotion={reducedMotion}
    >
      <Glow
        left={180}
        top={-300}
        size={420}
        color={WRAP_COLORS.royal}
        opacity={0.8}
      />
      <Starfield seed={12} />

      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 70,
          textAlign: "center",
          fontWeight: 400,
          fontSize: 30,
          lineHeight: 1.45,
        }}
      >
        <div className="wr-rise">{slide.title || "จากดาวคนละดวง"}</div>
        <div
          className="wr-rise"
          style={{
            color: WRAP_COLORS.blush,
            textShadow: "0 0 16px rgba(252,172,201,.5)",
            animationDelay: ".35s",
          }}
        >
          {slide.subtitle || "สู่กลุ่มดาวเดียวกัน"}
        </div>
      </div>

      {/* Constellation drawing itself */}
      <svg
        aria-hidden
        width={340}
        height={180}
        viewBox="0 0 340 180"
        style={{
          position: "absolute",
          left: 31,
          top: 200,
          filter: "drop-shadow(0 0 8px rgba(254,255,237,.6))",
        }}
      >
        <path
          d={CONSTELLATION_LINE}
          fill="none"
          stroke={WRAP_COLORS.lavender}
          strokeWidth={1.5}
          strokeDasharray="2 6"
          strokeLinecap="round"
        />
        <path
          className="wr-draw"
          d={CONSTELLATION_LINE}
          fill="none"
          stroke={WRAP_COLORS.blush}
          strokeWidth={1.6}
          strokeDasharray="430"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={0.85}
        />
        {CONSTELLATION_STARS.map(([x, y], index) => (
          <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(.16)`}>
            <path
              className="wr-star-pop"
              style={{ animationDelay: `${(0.7 + index * 0.25).toFixed(2)}s` }}
              d={SPARKLE_PATH}
              fill={
                index === CONSTELLATION_STARS.length - 1
                  ? WRAP_COLORS.lemon
                  : WRAP_COLORS.cream
              }
            />
          </g>
        ))}
      </svg>

      <img
        className="wr-planet"
        src="/images/wrap/v2/planet.webp"
        alt=""
        aria-hidden
        style={{
          position: "absolute",
          left: -160,
          top: 345,
          width: 821,
          height: 638,
          maxWidth: "none",
        }}
      />

      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 528,
          textAlign: "center",
          color: WRAP_COLORS.ink,
        }}
      >
        <div
          className="wr-rise"
          style={{
            fontWeight: 400,
            fontSize: 22,
            lineHeight: 1.45,
            animationDelay: "2.2s",
          }}
        >
          {message.map((line) => (
            <span key={line} style={{ display: "block" }}>
              {line}
            </span>
          ))}
        </div>
        <KeepsakeButton onClick={onNext} />
        <div
          className="wr-pop-in"
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 10,
            marginTop: 14,
          }}
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onReplay();
            }}
            style={{
              ...pillBase,
              width: 139,
              padding: "10px 0",
              border: `1.5px solid ${WRAP_COLORS.ink}`,
              background: "rgba(255,255,255,.35)",
              color: WRAP_COLORS.ink,
            }}
          >
            ดูอีกครั้ง
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onClose();
            }}
            style={{
              ...pillBase,
              width: 139,
              padding: "10px 0",
              border: `1.5px solid ${WRAP_COLORS.ink}`,
              background: "rgba(255,255,255,.35)",
              color: WRAP_COLORS.ink,
            }}
          >
            กลับหน้าหลัก
          </button>
        </div>
        <div
          className="wr-write"
          style={{
            fontFamily: WRAP_FONT.alexBrush,
            fontWeight: 400,
            fontSize: 32,
            color: "#FFFFFF",
            marginTop: 20,
            textShadow:
              "0 0 4px #FFFFFF,0 0 10px #FDD3EB,0 0 18px #DBBCF5,0 0 30px #B9A1ED,0 0 46px #8E7BD6",
          }}
        >
          see you among the stars
        </div>
      </div>

      <Sparkle
        left={70}
        top={186}
        size={14}
        color={WRAP_COLORS.lemon}
        glow={8}
        delay={0.2}
      />
      <Sparkle
        left={300}
        top={150}
        size={12}
        color={WRAP_COLORS.cream}
        glow={8}
        delay={1.1}
      />
      <Sparkle
        left={362}
        top={318}
        size={16}
        color={WRAP_COLORS.mint}
        glow={8}
        delay={0.6}
      />
      <Sparkle
        left={24}
        top={466}
        size={14}
        color={WRAP_COLORS.blush}
        glow={8}
        delay={1.7}
      />
      <Sparkle
        left={186}
        top={436}
        size={12}
        color={WRAP_COLORS.cream}
        glow={8}
        delay={0.9}
      />
      <Sparkle
        left={252}
        top={176}
        size={10}
        color={WRAP_COLORS.lavender}
        glow={8}
        delay={2}
      />

      {METEORS.map(([left, top, length, delay, duration]) => (
        <div
          key={`${left}-${top}`}
          aria-hidden
          className="wr-meteor"
          style={{
            position: "absolute",
            left,
            top,
            width: 0,
            height: 0,
            animationDelay: `${delay}s`,
            animationDuration: `${duration}s`,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: length,
              height: 2,
              borderRadius: 2,
              background: "linear-gradient(90deg,#FEFFED,rgba(254,255,237,0))",
              boxShadow: "0 0 8px rgba(254,255,237,.8)",
              transformOrigin: "0 50%",
              transform: "rotate(-35deg)",
            }}
          />
        </div>
      ))}

      {BURSTS.map(([left, top, radius, delay]) => (
        <div
          key={`${left}-${top}`}
          aria-hidden
          style={{ position: "absolute", left, top, width: 0, height: 0 }}
        >
          {Array.from({ length: 10 }, (_, index) => {
            const angle = (index * Math.PI) / 5;
            const color = BURST_COLORS[index % BURST_COLORS.length];
            return (
              <span
                key={index}
                className="wr-burst"
                style={
                  {
                    position: "absolute",
                    left: -3,
                    top: -3,
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: color,
                    boxShadow: `0 0 8px ${color}`,
                    "--dx": `${Math.round(Math.cos(angle) * radius)}px`,
                    "--dy": `${Math.round(Math.sin(angle) * radius)}px`,
                    animationDelay: `${delay}s`,
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
      ))}
    </WrapCanvas>
  );
}
