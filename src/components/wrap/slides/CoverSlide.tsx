/* eslint-disable @next/next/no-img-element */
"use client";

import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapCoverSlide } from "@/types/wrap";
import {
  BODONI_NUMERAL,
  Glow,
  Reveal,
  Sparkle,
  Starfield,
  enter,
} from "./decor";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";
import { WRAP_FONT } from "./wrap-fonts";

const CLOUD_PATH =
  "M30 92C12 92 0 79 0 63C0 47 13 37 29 38C31 18 50 4 72 8C85 -4 112 -2 123 16C139 4 166 10 172 33C189 33 200 47 200 62C200 79 187 92 170 92Z";

const CLOUDS = [
  {
    id: "a",
    left: -130,
    top: 560,
    width: 430,
    opacity: 0.92,
    duration: 5.5,
    delay: -1.5,
  },
  {
    id: "b",
    left: 140,
    top: 590,
    width: 420,
    opacity: 0.92,
    duration: 6.5,
    delay: -3,
  },
  {
    id: "c",
    left: -60,
    top: 656,
    width: 520,
    opacity: 1,
    duration: 7,
    delay: 0,
  },
] as const;

/** 01 · Cover: "Larngear WRAP" over a night sky with a pastel cloud horizon. */
export function CoverSlide({
  slide,
  reducedMotion,
  onNext,
}: WrapSlideRenderProps<WrapCoverSlide>) {
  return (
    <WrapCanvas
      background={WRAP_COLORS.midnight}
      ariaLabel="Larngear Wrap"
      reducedMotion={reducedMotion}
    >
      <Glow
        left={-90}
        top={-70}
        size={440}
        color={WRAP_COLORS.royal}
        opacity={0.95}
      />
      <Glow
        left={180}
        top={430}
        size={320}
        color={WRAP_COLORS.lavender}
        opacity={0.35}
      />
      <Glow
        left={-100}
        top={560}
        size={300}
        color={WRAP_COLORS.pink}
        opacity={0.3}
      />
      <Starfield seed={1} />

      {/* Crescent moon */}
      <Reveal delay={0.1} fadeOnly>
        <svg
          aria-hidden
          className="wr-float"
          viewBox="0 0 120 120"
          style={{
            position: "absolute",
            left: 251,
            top: 55,
            width: 151,
            height: 141,
            filter: "drop-shadow(0 0 26px rgba(255,241,212,.8))",
          }}
        >
          <path
            d="M74 2C42 6 18 33 18 66C18 98 44 118 72 118C92 118 108 109 118 94C112 96 105 97 98 97C64 97 38 70 38 38C38 23 45 10 57 2C62 1 68 1 74 2Z"
            fill={WRAP_COLORS.cream}
          />
        </svg>
      </Reveal>

      <Reveal delay={1.1} fadeOnly>
        <Sparkle
          left={118}
          top={132}
          size={36}
          color={WRAP_COLORS.cream}
          glow={11}
        />
        <Sparkle
          left={350}
          top={262}
          size={25}
          color={WRAP_COLORS.lemon}
          glow={8}
          delay={0.8}
        />
        <Sparkle
          left={44}
          top={500}
          size={20}
          color={WRAP_COLORS.mint}
          glow={6}
          delay={1.6}
        />
        <Sparkle
          left={325}
          top={546}
          size={31}
          color={WRAP_COLORS.blush}
          glow={9}
          delay={2.2}
          style={{ transform: "rotate(-8deg)" }}
        />
      </Reveal>

      {/* Title */}
      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 250,
          textAlign: "center",
        }}
      >
        <div className="wr-pop-up" style={enter(0.3)}>
          <div
            style={{
              fontFamily: WRAP_FONT.alexBrush,
              fontWeight: 400,
              fontSize: 86,
              lineHeight: 1,
              transform: "rotate(-5deg)",
              marginLeft: -36,
              textShadow: "0 0 24px rgba(219,188,245,.7)",
            }}
          >
            Larngear
          </div>
        </div>
        <h1
          className="wr-pop-up"
          style={{
            ...enter(0.6),
            ...BODONI_NUMERAL,
            margin: "4px 0 0",
            fontSize: 88,
            lineHeight: 1.1,
            letterSpacing: ".04em",
            textShadow: "0 0 30px rgba(219,188,245,.7)",
          }}
        >
          WRAP
        </h1>
      </div>

      <img
        className="wr-pop-up"
        src="/images/wrap/v2/scorpion.png"
        alt=""
        aria-hidden
        style={{
          position: "absolute",
          left: 24,
          top: 150,
          width: 82,
          height: 100,
          ...enter(0.85),
        }}
      />
      <img
        className="wr-pop-up"
        src="/images/wrap/v2/lion.png"
        alt=""
        aria-hidden
        style={{
          position: "absolute",
          left: 297,
          top: 400,
          width: 107,
          height: 120,
          ...enter(1.0),
        }}
      />

      {/* Pastel horizon and clouds */}
      <Reveal delay={1.25}>
        <div
          aria-hidden
          style={{
            position: "absolute",
            // Past the artboard, to reach the screen edge on short phones.
            left: -140,
            right: -140,
            top: 700,
            bottom: -60,
            background:
              "linear-gradient(180deg,#D9B8EE 0%,#EFD3E6 45%,#FFE7A3 100%)",
            boxShadow: "0 -30px 40px 10px #D9B8EE",
          }}
        />
        {CLOUDS.map((cloud) => (
          <svg
            key={cloud.id}
            aria-hidden
            className="wr-cloud"
            viewBox="0 0 200 92"
            width={cloud.width}
            height={Math.round((cloud.width * 92) / 200)}
            style={{
              position: "absolute",
              left: cloud.left,
              top: cloud.top,
              opacity: cloud.opacity,
              animationDuration: `${cloud.duration}s`,
              animationDelay: `${cloud.delay}s`,
              filter: "drop-shadow(0 0 22px rgba(201,168,242,.6))",
            }}
          >
            <defs>
              <linearGradient
                id={`wr-cloud-${cloud.id}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0" stopColor="#B9A1ED" />
                <stop offset=".5" stopColor="#E6C6EE" />
                <stop offset="1" stopColor="#FFE7A3" />
              </linearGradient>
            </defs>
            <path d={CLOUD_PATH} fill={`url(#wr-cloud-${cloud.id})`} />
          </svg>
        ))}
      </Reveal>

      {/* Swipe-up cue */}
      <button
        type="button"
        className="wr-pop-up"
        data-allow-swipe="true"
        onClick={(event) => {
          event.stopPropagation();
          onNext();
        }}
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 734,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
          background: "none",
          border: 0,
          padding: 0,
          cursor: "pointer",
          font: "inherit",
          color: "inherit",
          ...enter(1.7),
        }}
      >
        <svg
          aria-hidden
          className="wr-float"
          width={28}
          height={28}
          viewBox="0 0 24 24"
          fill="none"
          stroke={WRAP_COLORS.ink}
          strokeWidth={2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: "drop-shadow(0 0 6px rgba(255,231,163,.9))" }}
        >
          <path d="M6 15l6-6 6 6" />
        </svg>
        <span
          style={{
            display: "inline-block",
            padding: "10px 22px",
            borderRadius: 999,
            background: WRAP_COLORS.ink,
            color: WRAP_COLORS.cream,
            fontSize: 16,
            fontWeight: 500,
            lineHeight: 1.5,
            boxShadow: "0 6px 20px rgba(7,39,77,.35)",
          }}
        >
          {slide.swipeHint || "ปัดขึ้นเพื่อย้อนดูเรื่องราวของเรา"}
        </span>
      </button>
    </WrapCanvas>
  );
}
