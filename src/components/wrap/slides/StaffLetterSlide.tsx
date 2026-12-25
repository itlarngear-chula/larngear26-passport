"use client";

import { type CSSProperties, useEffect, useState } from "react";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapStaffLetterSlide } from "@/types/wrap";
import {
  Glow,
  Heart,
  Reveal,
  Sparkle,
  SoftStar,
  Starfield,
  enter,
  splitLines,
} from "./decor";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";

const MINT = "#BDF7EA";
const ROSE = "#FFD3ED";
const PEACH = "#FFD7A7";
const PINK = "#FFBAE2";

/** Letter paper; it is taller than in the design to hold the video. */
const PAPER = { left: 35.8, top: 96, width: 334.7, height: 440 } as const;
/** 16:9 video frame centred on the visible part of the paper. */
const VIDEO = { left: 52, top: 176, width: 302, height: 170 } as const;

function StaffVideo({
  videoUrl,
  posterUrl,
}: {
  videoUrl: string | null;
  posterUrl: string | null;
}) {
  const frame = {
    position: "absolute",
    left: VIDEO.left,
    top: VIDEO.top,
    width: VIDEO.width,
    height: VIDEO.height,
    borderRadius: 12,
    overflow: "hidden",
    boxSizing: "border-box",
    border: "1.5px solid #E8D9F6",
  } as const;

  if (videoUrl) {
    return (
      <video
        src={videoUrl}
        // iPhones load nothing until play, so show a frame instead of black.
        poster={posterUrl ?? undefined}
        controls
        playsInline
        preload="metadata"
        aria-label="วิดีโอจากพี่ ๆ"
        // Taps on the player must not move the story.
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => event.stopPropagation()}
        style={{ ...frame, objectFit: "cover", background: "#081738" }}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label="วิดีโอจากพี่ ๆ เร็ว ๆ นี้"
      style={{
        ...frame,
        background:
          "linear-gradient(135deg,#DBBCF5 0%,#E9C9F3 50%,#FDD3EB 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        color: WRAP_COLORS.navy,
      }}
    >
      <div
        aria-hidden
        style={{
          width: 56,
          height: 56,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          background: WRAP_COLORS.navy,
          boxShadow: "0 6px 16px rgba(63,63,149,.3)",
        }}
      >
        <svg width={20} height={23} viewBox="0 0 30 34">
          <path
            d="M4 3.5v27a2 2 0 0 0 3 1.7l22-13.5a2 2 0 0 0 0-3.4L7 1.8A2 2 0 0 0 4 3.5Z"
            fill="#FFF8EA"
          />
        </svg>
      </div>
      <div style={{ lineHeight: 1.4 }}>
        <div style={{ fontSize: 17, fontWeight: 500 }}>วิดีโอจากพี่ ๆ</div>
        <div style={{ fontSize: 13, opacity: 0.7 }}>เร็ว ๆ นี้</div>
      </div>
    </div>
  );
}

function StaffLetterContent({ text }: { text: string }) {
  return (
    <div
      style={{
        position: "absolute",
        left: VIDEO.left,
        top: VIDEO.top,
        width: VIDEO.width,
        height: VIDEO.height,
        boxSizing: "border-box",
        overflowY: "auto",
        padding: "12px 15px",
        borderRadius: 12,
        background: "linear-gradient(180deg,#FFF8EA,#FFF1D6)",
        color: WRAP_COLORS.navy,
        fontSize: 20,
        fontWeight: 600,
        textAlign: "center",
        lineHeight: 1.65,
        whiteSpace: "pre-wrap",
      }}
    >
      {text}
    </div>
  );
}

/** Where the tilted envelope sits before it is opened. */
const ENVELOPE = { left: 11.6, top: 623.5, width: 465, height: 316 } as const;
/** The open envelope (pocket) in front of the letter. */
const POCKET = { left: 27.4, top: 425.8, width: 351.5, height: 228.4 } as const;

/** Opening timeline in ms, measured from the tap. */
const T = {
  envelopeMove: 700,
  flapDelay: 600,
  flap: 450,
  swapDelay: 1000,
  swap: 300,
  skyDelay: 250,
  sky: 900,
  letterDelay: 1100,
  letter: 900,
  signoffDelay: 1800,
  done: 2100,
} as const;

const NIGHT_SKY =
  "linear-gradient(180deg,#081738 0%,#171B4A 38%,#292D60 70%,#3F3F95 100%)";

const EASE = "cubic-bezier(.4,0,.2,1)";
const EASE_OUT = "cubic-bezier(.2,.8,.2,1)";

type Phase = "closed" | "opening" | "open";

/**
 * 10 + 11 · Staff letter, one continuous scene. Closed: a tilted envelope the
 * camper taps (forward navigation is locked until the letter is out). The
 * tap straightens the envelope into place, flips its flap, turns the sky to
 * night and slides the letter out; the letter holds the staff's video, a
 * placeholder until `videoUrl` is set.
 */
export function StaffLetterSlide({
  slide,
  reducedMotion,
  onLockNavigation,
}: WrapSlideRenderProps<WrapStaffLetterSlide>) {
  const [phase, setPhase] = useState<Phase>("closed");
  const [contentMode, setContentMode] = useState<"video" | "letter">(
    slide.videoUrl ? "video" : "letter",
  );
  const started = phase !== "closed";
  const isOpen = phase === "open";

  useEffect(() => {
    onLockNavigation(!isOpen);
    return () => onLockNavigation(false);
  }, [isOpen, onLockNavigation]);

  useEffect(() => {
    if (phase !== "opening") return;
    const timer = window.setTimeout(() => setPhase("open"), T.done);
    return () => window.clearTimeout(timer);
  }, [phase]);

  /** A CSS transition, or none when motion is reduced. */
  const move = (property: string, ms: number, delay = 0, ease = EASE) =>
    reducedMotion ? "none" : `${property} ${ms}ms ${ease} ${delay}ms`;

  const teaser = splitLines(slide.teaser, [
    "ระหว่างที่น้องเขียน",
    "พี่ก็แอบเขียน",
    "ถึงน้องอยู่เหมือนกัน...",
  ]);
  const tapHint = slide.tapHint || "แตะเพื่อเปิดอ่านจดหมาย";

  // The envelope is positioned where the pocket ends up; before the tap it
  // is moved back down, tilted and full size.
  const envelopeTransform = started
    ? `translate(0px, 0px) rotate(0deg) scale(${POCKET.width / ENVELOPE.width}, ${POCKET.height / ENVELOPE.height})`
    : `translate(${ENVELOPE.left - POCKET.left}px, ${ENVELOPE.top - POCKET.top}px) rotate(-16.5deg) scale(1, 1)`;

  const layer: CSSProperties = { position: "absolute", inset: 0 };

  return (
    <WrapCanvas
      background="linear-gradient(170deg,#FFF6E2 0%,#FFF1DC 30%,#FFE4EE 68%,#F1E2FB 100%)"
      color={WRAP_COLORS.ink}
      ariaLabel="จดหมายจากพี่ ๆ"
      reducedMotion={reducedMotion}
      backdrop={
        <div
          aria-hidden
          style={{
            ...layer,
            opacity: started ? 1 : 0,
            transition: move("opacity", T.sky, T.skyDelay),
            background: NIGHT_SKY,
          }}
        />
      }
    >
      {/* Night sky of the open letter, faded in over the day sky. */}
      <div
        aria-hidden
        style={{
          ...layer,
          pointerEvents: "none",
          opacity: started ? 1 : 0,
          transition: move("opacity", T.sky, T.skyDelay),
          background: NIGHT_SKY,
        }}
      >
        <Glow
          left={-90}
          top={-80}
          size={400}
          color={WRAP_COLORS.royal}
          opacity={0.85}
        />
        <Glow
          left={180}
          top={300}
          size={320}
          color={WRAP_COLORS.lavender}
          opacity={0.3}
        />
        <Glow
          left={-110}
          top={600}
          size={320}
          color={WRAP_COLORS.pink}
          opacity={0.28}
        />
        <Starfield seed={11} count={55} />
        <Sparkle
          left={18}
          top={58}
          size={14}
          color={WRAP_COLORS.lemon}
          className="wr-blink"
        />
        <Sparkle
          left={360}
          top={66}
          size={12}
          color={WRAP_COLORS.cream}
          className="wr-blink"
          delay={0.7}
        />
        <Sparkle
          left={196}
          top={46}
          size={10}
          color={WRAP_COLORS.mint}
          className="wr-blink"
          delay={1.4}
        />
        <Sparkle
          left={30}
          top={720}
          size={14}
          color={WRAP_COLORS.blush}
          className="wr-blink"
          delay={2.1}
        />
        <Sparkle
          left={350}
          top={740}
          size={16}
          color={WRAP_COLORS.lavender}
          className="wr-blink"
          delay={1}
        />
        <Sparkle
          left={200}
          top={790}
          size={10}
          color={WRAP_COLORS.cream}
          className="wr-blink"
          delay={2.6}
        />
      </div>

      {/* Day-sky teaser, faded out when the envelope is tapped. */}
      <div
        aria-hidden={started}
        style={{
          ...layer,
          pointerEvents: "none",
          opacity: started ? 0 : 1,
          transition: move("opacity", 400),
        }}
      >
        <Reveal delay={0.2} fadeOnly>
          <SoftStar left={32.6} top={146.3} size={19} color={MINT} />
          <Heart left={-1} top={178.3} size={20} color={ROSE} />
          <SoftStar left={311.5} top={159.9} size={19} color={PEACH} />
          <Heart left={380} top={107.9} size={22} color={MINT} />
          <Heart left={352.6} top={459.8} size={20} color={ROSE} />
        </Reveal>

        <div
          style={{
            position: "absolute",
            left: 12,
            right: 12,
            top: 150,
            textAlign: "center",
            fontWeight: 500,
            fontSize: 35,
            lineHeight: "60px",
            color: WRAP_COLORS.navy,
          }}
        >
          {teaser.map((line, index) => (
            <div
              key={line}
              className="wr-pop-up"
              style={enter(0.3 + index * 0.3)}
            >
              {line}
            </div>
          ))}
        </div>

        <Reveal delay={1.6}>
          <div
            style={{
              position: "absolute",
              left: 96,
              width: 240,
              top: 532,
              textAlign: "center",
              transform: "rotate(-16.5deg)",
              fontSize: 18,
              fontWeight: 400,
              color: WRAP_COLORS.navy,
              whiteSpace: "nowrap",
            }}
          >
            {tapHint}
          </div>
        </Reveal>
      </div>

      {/* The letter rises out of the pocket; clipped at the pocket's base. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: POCKET.top + POCKET.height - 14,
          overflow: "hidden",
          pointerEvents: isOpen ? "auto" : "none",
        }}
      >
        <div
          style={{
            ...layer,
            opacity: started ? 1 : 0,
            transform: started ? "translateY(0px)" : "translateY(380px)",
            transition: [
              move("transform", T.letter, T.letterDelay, EASE_OUT),
              move("opacity", 200, T.letterDelay),
            ].join(", "),
          }}
        >
          <div
            aria-hidden
            style={{
              position: "absolute",
              ...PAPER,
              borderRadius: 15,
              border: "1.5px solid #E8D9F6",
              boxSizing: "border-box",
              background: "linear-gradient(180deg,#FFF8EA,#FFF1D6)",
            }}
          />
          {contentMode === "video" && slide.videoUrl ? (
            <StaffVideo
              videoUrl={slide.videoUrl}
              posterUrl={slide.posterUrl ?? null}
            />
          ) : (
            <StaffLetterContent text={slide.text} />
          )}
          {slide.videoUrl && (
            <div
              role="group"
              aria-label="เลือกวิดีโอหรือจดหมาย"
              style={{
                position: "absolute",
                left: VIDEO.left,
                top: VIDEO.top + VIDEO.height + 9,
                width: VIDEO.width,
                display: "flex",
                justifyContent: "center",
                gap: 8,
              }}
            >
              {(["video", "letter"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={contentMode === mode}
                  onClick={(event) => {
                    event.stopPropagation();
                    setContentMode(mode);
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                  style={{
                    border: "1px solid #B9A5D8",
                    borderRadius: 999,
                    padding: "5px 12px",
                    color: WRAP_COLORS.navy,
                    background: contentMode === mode ? "#E8D9F6" : "#FFF8EA",
                    font: "inherit",
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  {mode === "video" ? "วิดีโอ" : "จดหมาย"}
                </button>
              ))}
            </div>
          )}
          <SoftStar left={60} top={104} size={15} color={MINT} />
          <Heart left={330} top={104} size={16} color={ROSE} />
        </div>
      </div>

      {/* Open envelope (pocket) in front of the letter. */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          ...POCKET,
          pointerEvents: "none",
          opacity: started ? 1 : 0,
          transition: move("opacity", T.swap, T.swapDelay),
        }}
      >
        <Pocket />
      </div>

      {/* Closed envelope: straightens into the pocket's place, then opens. */}
      <Reveal delay={1.25}>
        <button
          type="button"
          aria-label={tapHint}
          aria-hidden={started}
          tabIndex={started ? -1 : 0}
          disabled={started}
          onClick={(event) => {
            event.stopPropagation();
            setPhase(reducedMotion ? "open" : "opening");
          }}
          style={{
            position: "absolute",
            left: POCKET.left,
            top: POCKET.top,
            width: ENVELOPE.width,
            height: ENVELOPE.height,
            padding: 0,
            border: 0,
            background: "none",
            cursor: started ? "default" : "pointer",
            pointerEvents: started ? "none" : "auto",
            transformOrigin: "0 0",
            transform: envelopeTransform,
            opacity: started ? 0 : 1,
            transition: [
              move("transform", T.envelopeMove),
              move("opacity", T.swap, T.swapDelay),
            ].join(", "),
          }}
        >
          <ClosedEnvelope
            floating={!started}
            flapOpen={started}
            flapTransition={move("transform", T.flap, T.flapDelay)}
          />
        </button>
      </Reveal>

      <Reveal delay={1.25} fadeOnly>
        <div
          aria-hidden
          style={{
            ...layer,
            // Full-screen layer above the envelope: must let taps through.
            pointerEvents: "none",
            opacity: started ? 0 : 1,
            transition: move("opacity", 300),
          }}
        >
          <SoftStar left={87.3} top={627.7} size={19} color={PEACH} />
          <SoftStar left={241} top={648.8} size={19} color={PINK} />
        </div>
      </Reveal>

      <div
        aria-hidden
        style={{
          ...layer,
          pointerEvents: "none",
          opacity: started ? 1 : 0,
          transition: move("opacity", 500, T.signoffDelay),
        }}
      >
        <Heart left={377.8} top={202} size={18} color={MINT} />
        <Heart left={10.5} top={517.7} size={18} color={ROSE} />
        <SoftStar left={140.9} top={540.4} size={17} color={PEACH} />
        <SoftStar left={265.1} top={558.3} size={17} color={PINK} />
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 678,
          textAlign: "center",
          fontSize: 19,
          fontWeight: 500,
          color: WRAP_COLORS.cream,
          opacity: started ? 1 : 0,
          transform: started ? "translateY(0px)" : "translateY(12px)",
          transition: [
            move("opacity", 500, T.signoffDelay),
            move("transform", 500, T.signoffDelay, EASE_OUT),
          ].join(", "),
        }}
      >
        {started ? slide.signoff : null}
      </div>
    </WrapCanvas>
  );
}

/** The sealed envelope; its flap flips up when the letter is opened. */
function ClosedEnvelope({
  floating,
  flapOpen,
  flapTransition,
}: {
  floating: boolean;
  flapOpen: boolean;
  flapTransition: string;
}) {
  return (
    <svg
      aria-hidden
      className={floating ? "wr-envelope" : undefined}
      width={ENVELOPE.width}
      height={ENVELOPE.height}
      viewBox="0 0 465 316"
      style={{
        display: "block",
        overflow: "visible",
        filter: "drop-shadow(0 14px 26px rgba(63,63,149,.18))",
      }}
    >
      <defs>
        <clipPath id="wr-env-clip">
          <rect x="0" y="0" width="465" height="316" rx="24" />
        </clipPath>
        <linearGradient
          id="wr-env-body"
          x1="0"
          y1="0"
          x2="0"
          y2="316"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#C7B2F1" />
          <stop offset="1" stopColor="#E5C6F0" />
        </linearGradient>
        <linearGradient
          id="wr-env-left"
          x1="0"
          y1="0"
          x2="209"
          y2="316"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#998ADF" />
          <stop offset="1" stopColor="#B4A3EC" />
        </linearGradient>
        <linearGradient
          id="wr-env-right"
          x1="465"
          y1="0"
          x2="233"
          y2="316"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#C6AEEF" />
          <stop offset="1" stopColor="#D8BDF2" />
        </linearGradient>
        <linearGradient
          id="wr-env-front"
          x1="0"
          y1="158"
          x2="326"
          y2="316"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#B8A5EE" />
          <stop offset=".55" stopColor="#E4C2F0" />
          <stop offset="1" stopColor="#FBCDEA" />
        </linearGradient>
        <linearGradient
          id="wr-env-flap"
          x1="0"
          y1="0"
          x2="233"
          y2="212"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#BFA9F0" />
          <stop offset=".6" stopColor="#D7BFF3" />
          <stop offset="1" stopColor="#F4CDEE" />
        </linearGradient>
      </defs>
      <g clipPath="url(#wr-env-clip)">
        <rect x="0" y="0" width="465" height="316" fill="url(#wr-env-body)" />
        <path d="M0 10L219 202L0 316Z" fill="url(#wr-env-left)" />
        <path d="M465 10L247 202L465 316Z" fill="url(#wr-env-right)" />
        <path d="M0 316L233 158L465 316Z" fill="url(#wr-env-front)" />
      </g>
      {/* Flap hinged on the top edge; flipping it opens the envelope. */}
      <g
        style={{
          transformBox: "view-box",
          transformOrigin: "232.5px 0px",
          transform: flapOpen ? "scaleY(-0.55)" : "scaleY(1)",
          transition: flapTransition,
        }}
      >
        <path
          d="M0 0H465L251 214Q233 234 215 214Z"
          fill="#B99CE3"
          opacity=".35"
        />
        <path d="M0 0H465L251 198Q233 216 215 198Z" fill="url(#wr-env-flap)" />
      </g>
    </svg>
  );
}

/** Front of the open envelope that the letter sits in. */
function Pocket() {
  return (
    <svg
      width={POCKET.width}
      height={POCKET.height}
      viewBox="0 0 334 217"
      style={{ display: "block" }}
    >
      <defs>
        <clipPath id="wr-pocket-clip">
          <path d="M0 0H334V203Q334 217 320 217H14Q0 217 0 203Z" />
        </clipPath>
        <linearGradient
          id="wr-pocket-left"
          x1="0"
          y1="0"
          x2="0"
          y2="217"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#C3AFF0" />
          <stop offset="1" stopColor="#B09CEB" />
        </linearGradient>
        <linearGradient
          id="wr-pocket-right"
          x1="334"
          y1="0"
          x2="250"
          y2="217"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#E2C5F4" />
          <stop offset="1" stopColor="#CBB3F0" />
        </linearGradient>
        <linearGradient
          id="wr-pocket-front"
          x1="60"
          y1="90"
          x2="300"
          y2="217"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#C6ABF0" />
          <stop offset=".55" stopColor="#E0BCF1" />
          <stop offset="1" stopColor="#FCCDEB" />
        </linearGradient>
      </defs>
      <g clipPath="url(#wr-pocket-clip)">
        <path d="M0 6Q0 2 4 4L146 92L0 217Z" fill="url(#wr-pocket-left)" />
        <path
          d="M334 6Q334 2 330 4L188 92L334 217Z"
          fill="url(#wr-pocket-right)"
        />
        <path
          d="M0 217L141 92Q167 66 193 92L334 217Z"
          fill="url(#wr-pocket-front)"
        />
      </g>
    </svg>
  );
}
