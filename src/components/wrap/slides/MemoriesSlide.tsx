/* eslint-disable @next/next/no-img-element */
"use client";

import {
  type CSSProperties,
  Fragment,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import type { WrapMemoriesSlide, WrapMemoryPhoto } from "@/types/wrap";
import { Glow, Reveal, Starfield, enter } from "./decor";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";
import { WRAP_FONT } from "./wrap-fonts";

const GLOWING_LINE =
  "drop-shadow(0 0 3px rgba(254,255,237,.95)) drop-shadow(0 0 10px rgba(219,188,245,.9))";

/** Constellation artwork scattered behind the photos. */
const CONSTELLATIONS: ReadonlyArray<{
  src: string;
  style: CSSProperties;
}> = [
  {
    src: "constellation-1",
    style: { left: 204, top: 130, width: 190, height: 113 },
  },
  {
    src: "constellation-3",
    style: { left: 236, top: 448, width: 170, height: 124 },
  },
  {
    src: "constellation-2",
    style: { left: 222, top: 645, width: 170, height: 147 },
  },
  {
    src: "constellation-4",
    style: { left: 6, top: 676, width: 210, height: 138 },
  },
  {
    src: "constellation-3",
    style: {
      left: 268,
      top: 30,
      width: 130,
      height: 95,
      opacity: 0.85,
      transform: "scaleX(-1)",
    },
  },
  {
    src: "constellation-2",
    style: {
      left: 4,
      top: 124,
      width: 100,
      height: 87,
      opacity: 0.85,
      transform: "scaleX(-1)",
    },
  },
  {
    src: "constellation-3",
    style: {
      left: -10,
      top: 396,
      width: 96,
      height: 70,
      opacity: 0.85,
      transform: "rotate(90deg)",
    },
  },
  {
    src: "constellation-1",
    style: {
      left: 268,
      top: 574,
      width: 124,
      height: 73,
      opacity: 0.85,
      transform: "scaleX(-1)",
    },
  },
  {
    src: "constellation-4",
    style: {
      left: 136,
      top: 786,
      width: 136,
      height: 90,
      opacity: 0.85,
      transform: "scaleX(-1)",
    },
  },
];

/** Twinkling sparkle images: [left, top, size, delay]. */
const SPARKLES: ReadonlyArray<readonly [number, number, number, number]> = [
  [176, 166, 60, 0.4],
  [318, 603, 44, 1.7],
  [18, 652, 32, 2.6],
  [181, 765, 30, 1.1],
  [351, 117, 30, 2.1],
];

/** Photo slots; empty ones show a placeholder. */
const PHOTO_COUNT = 6;
/** Drag distance (px) that throws the top photo away. */
const THROW_PX = 90;
/** How long a thrown photo takes to leave the screen. */
const THROW_MS = 320;
/** Polaroid size and where the stack sits on the canvas. */
const CARD = {
  left: 31,
  top: 180,
  width: 340,
  imageWidth: 316,
  imageHeight: 360,
} as const;
/** How the photos under the top one peek out: [x, y, rotate, scale]. */
const UNDER = [
  [0, 0, -2, 1],
  [-12, 14, -7, 0.96],
  [14, 26, 6, 0.92],
] as const;

/** Photo stand-in shown until the staff add a picture. */
function PhotoPlaceholder() {
  return (
    <div
      role="img"
      aria-label="รูปจากพี่ ๆ เร็ว ๆ นี้"
      style={{
        width: CARD.imageWidth,
        height: CARD.imageHeight,
        borderRadius: 3,
        background:
          "linear-gradient(160deg,#DBBCF5 0%,#E9C9F3 45%,#FDD3EB 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        color: WRAP_COLORS.ink,
      }}
    >
      <svg aria-hidden width={72} height={60} viewBox="0 0 34 28" fill="none">
        <path
          d="M4 6h6l2.5-3.5h9L24 6h6a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinejoin="round"
          opacity={0.5}
        />
        <circle
          cx={17}
          cy={15}
          r={5.5}
          stroke="currentColor"
          strokeWidth={1.6}
          opacity={0.5}
        />
      </svg>
      <span style={{ fontSize: 22, fontWeight: 500, opacity: 0.75 }}>
        รูปจากพี่ ๆ
      </span>
    </div>
  );
}

/** 08 · "ความทรงจำของบ้านเรา": polaroid photos picked by the staff. */
export function MemoriesSlide({
  slide,
  reducedMotion,
  onNext,
  onPrev,
  onLockNavigation,
}: WrapSlideRenderProps<WrapMemoriesSlide>) {
  // Once the staff upload pictures show just those; until then, placeholders.
  const uploaded = slide.photos
    .filter((photo) => photo.imageUrl)
    .slice(0, PHOTO_COUNT);
  const photos: Array<WrapMemoryPhoto | null> =
    uploaded.length > 0
      ? uploaded
      : Array.from(
          { length: PHOTO_COUNT },
          (_, index) => slide.photos[index] ?? null,
        );

  return (
    <WrapCanvas
      background={WRAP_COLORS.indigo}
      ariaLabel={slide.headline || "ความทรงจำของบ้านเรา"}
      reducedMotion={reducedMotion}
    >
      <Glow
        left={-100}
        top={-40}
        size={360}
        color={WRAP_COLORS.pink}
        opacity={0.3}
      />
      <Glow
        left={120}
        top={380}
        size={420}
        color={WRAP_COLORS.royal}
        opacity={0.7}
      />
      <Starfield seed={8} />

      <Reveal delay={0.5} fadeOnly>
        <img
          src="/images/wrap/v2/star-flare.png"
          alt=""
          aria-hidden
          style={{
            position: "absolute",
            left: -14,
            top: -14,
            width: 130,
            height: 137,
            transform: "rotate(180deg)",
            opacity: 0.85,
          }}
        />
        <img
          src="/images/wrap/v2/warm-glow.png"
          alt=""
          aria-hidden
          style={{
            position: "absolute",
            left: 150,
            top: 400,
            width: 260,
            height: 279,
            opacity: 0.55,
          }}
        />
        {CONSTELLATIONS.map((item) => (
          <img
            key={`${item.src}-${String(item.style.left)}-${String(item.style.top)}`}
            src={`/images/wrap/v2/${item.src}.png`}
            alt=""
            aria-hidden
            style={{
              position: "absolute",
              filter: GLOWING_LINE,
              ...item.style,
            }}
          />
        ))}
      </Reveal>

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
            fontWeight: 400,
            fontSize: 30,
            lineHeight: 1.45,
            ...enter(0.15),
          }}
        >
          {slide.headline || "ความทรงจำของบ้านเรา"}
        </div>
        <div
          className="wr-pop-up"
          style={{ fontSize: 15, color: WRAP_COLORS.lavender, ...enter(0.4) }}
        >
          {slide.subline || "บางช่วงเวลาที่พี่ ๆ แอบเก็บไว้"}
        </div>
      </div>

      <Reveal delay={2.1} fadeOnly>
        {SPARKLES.map(([left, top, size, delay]) => (
          <img
            key={`${left}-${top}`}
            className="wr-blink"
            src="/images/wrap/v2/sparkle.png"
            alt=""
            aria-hidden
            style={{
              position: "absolute",
              left,
              top,
              width: size,
              height: size,
              animationDelay: `${delay}s`,
            }}
          />
        ))}
      </Reveal>

      {/* Polaroid stack; swiping throws each photo away. */}
      <Reveal delay={0.1} fadeOnly>
        <PhotoStack
          photos={photos}
          reducedMotion={reducedMotion}
          onNext={onNext}
          onPrev={onPrev}
          onLockNavigation={onLockNavigation}
        />
      </Reveal>
    </WrapCanvas>
  );
}

/**
 * The photos as a stack of polaroids. Drag the top photo in any direction to
 * throw it away; tapping the right of the screen throws it too, tapping the
 * left brings the last one back (or goes to the previous page). Throwing
 * away the last photo moves on to the next slide.
 */
function PhotoStack({
  photos,
  reducedMotion,
  onNext,
  onPrev,
  onLockNavigation,
}: {
  photos: Array<WrapMemoryPhoto | null>;
  reducedMotion: boolean;
  onNext: () => void;
  onPrev: () => void;
  onLockNavigation: (locked: boolean) => void;
}) {
  const count = photos.length;
  /** How many photos have been thrown away (from the top of the stack). */
  const [thrown, setThrown] = useState(0);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [flight, setFlight] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const timer = useRef<number | null>(null);

  const done = thrown >= count;
  useEffect(() => {
    onLockNavigation(!done);
    return () => onLockNavigation(false);
  }, [done, onLockNavigation]);
  // Throwing away the last photo moves the story on by itself.
  useEffect(() => {
    if (!done) return;
    const next = window.setTimeout(onNext, reducedMotion ? 0 : 150);
    return () => window.clearTimeout(next);
  }, [done, onNext, reducedMotion]);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  function throwTop(dx: number, dy: number) {
    if (flight || done) return;
    const length = Math.hypot(dx, dy) || 1;
    const away = { x: (dx / length) * 1100, y: (dy / length) * 1100 };
    const finish = () => {
      setThrown((value) => value + 1);
      setFlight(null);
      setDrag({ x: 0, y: 0 });
    };
    if (reducedMotion) {
      finish();
      return;
    }
    setFlight(away);
    timer.current = window.setTimeout(finish, THROW_MS);
  }

  function bringBack() {
    if (flight) return;
    if (thrown === 0) onPrev();
    else setThrown((value) => value - 1);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (flight || (event.pointerType === "mouse" && event.button !== 0)) return;
    start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
    setIsDragging(true);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic events have no active pointer.
    }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (start.current?.id !== event.pointerId) return;
    setDrag({
      x: event.clientX - start.current.x,
      y: event.clientY - start.current.y,
    });
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (start.current?.id !== event.pointerId) return;
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    start.current = null;
    setIsDragging(false);
    if (Math.hypot(dx, dy) >= THROW_PX) {
      throwTop(dx, dy);
    } else if (Math.hypot(dx, dy) < 10) {
      setDrag({ x: 0, y: 0 });
      const rect = event.currentTarget.getBoundingClientRect();
      if ((event.clientX - rect.left) / rect.width < 0.33) bringBack();
      else throwTop(-1, 0);
    } else {
      setDrag({ x: 0, y: 0 });
    }
  }

  return (
    <div
      data-gesture-owner={done ? undefined : "true"}
      role="group"
      aria-roledescription="carousel"
      aria-label="รูปความทรงจำ ปัดเพื่อดูรูปถัดไป"
      tabIndex={done ? -1 : 0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        start.current = null;
        setIsDragging(false);
        setDrag({ x: 0, y: 0 });
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.stopPropagation();
          throwTop(-1, 0);
        }
      }}
      style={{
        position: "absolute",
        inset: 0,
        touchAction: "none",
        // Once every photo is gone, taps reach the page and the viewer.
        pointerEvents: done ? "none" : "auto",
        cursor: isDragging ? "grabbing" : "grab",
      }}
    >
      {/* Bottom of the stack first, so the top photo is drawn last. */}
      {photos.map((_, offset) => {
        const index = count - 1 - offset;
        const depth = index - thrown;
        if (depth < 0) return null;
        const isTop = depth === 0;
        const [x, y, rotate, scale] = UNDER[Math.min(depth, UNDER.length - 1)];
        const move = isTop ? (flight ?? drag) : { x, y };
        const tilt = isTop ? rotate + move.x / 16 : rotate;
        const animate = !reducedMotion && !(isTop && isDragging);
        return (
          <Polaroid
            key={index}
            photo={photos[index]}
            hidden={!isTop}
            style={{
              transform: `translate(${move.x}px, ${move.y}px) rotate(${tilt}deg) scale(${scale})`,
              transition: animate
                ? `transform ${THROW_MS}ms cubic-bezier(.2,.8,.2,1)`
                : "none",
            }}
          />
        );
      })}

      <div
        aria-hidden
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: CARD.top + CARD.imageHeight + 116,
          textAlign: "center",
          fontSize: 14,
          color: WRAP_COLORS.lavender,
          opacity: done ? 0 : 1,
        }}
      >
        ปัดเพื่อดูรูปถัดไป
      </div>
      <span className="sr-only" aria-live="polite">
        {done ? "" : `รูปที่ ${thrown + 1} จาก ${count}`}
      </span>
    </div>
  );
}

/** Caption size by length (captions are up to 100 characters). */
function captionFontSize(caption: string): number {
  const length = Array.from(caption).length;
  if (length <= 20) return 22;
  if (length <= 34) return 18;
  if (length <= 60) return 15;
  return 14;
}

/** Longest caption that surely fits three lines when broken at its spaces. */
const PHRASED_CAPTION_MAX = 70;

/**
 * Splits a caption at its spaces so lines break between Thai phrases; the
 * browser's own guess can cut a word such as "กลุ่ม" in half. Emoji and "ๆ"
 * stay with the phrase before them. Longer captions fill the lines instead.
 */
function captionPhrases(caption: string): Array<string> {
  if (Array.from(caption).length > PHRASED_CAPTION_MAX) return [caption];
  return caption.trim().split(/\s+(?=\S{4})/u);
}

function Polaroid({
  photo,
  hidden,
  style,
}: {
  photo: WrapMemoryPhoto | null;
  hidden: boolean;
  style: CSSProperties;
}) {
  const caption = photo?.caption ?? "";
  return (
    <figure
      aria-hidden={hidden}
      style={{
        position: "absolute",
        left: CARD.left,
        top: CARD.top,
        width: CARD.width,
        margin: 0,
        padding: "12px 12px 0",
        boxSizing: "border-box",
        background: WRAP_COLORS.cream,
        borderRadius: 6,
        boxShadow: "0 12px 34px rgba(0,0,0,.38)",
        userSelect: "none",
        ...style,
      }}
    >
      {photo?.imageUrl ? (
        <img
          src={photo.imageUrl}
          alt={caption}
          draggable={false}
          style={{
            display: "block",
            width: CARD.imageWidth,
            height: CARD.imageHeight,
            objectFit: "cover",
            borderRadius: 3,
          }}
        />
      ) : (
        <PhotoPlaceholder />
      )}
      {/* A fixed-height caption: long captions get smaller, never taller, so
          the polaroid never grows over the swipe hint below it. */}
      <figcaption
        style={{
          height: 60,
          padding: "0 4px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          fontFamily: WRAP_FONT.sriracha,
          fontWeight: 400,
          fontSize: captionFontSize(caption),
          color: WRAP_COLORS.ink,
          textAlign: "center",
          lineHeight: 1.2,
        }}
      >
        <span
          style={{
            maxHeight: "100%",
            // Even lines, so a long caption never leaves one word alone.
            textWrap: "balance",
            // Room for tone marks above and vowels below the lines.
            padding: "3px 0",
          }}
        >
          {caption ? (
            captionPhrases(caption).map((phrase, index) => (
              <Fragment key={index}>
                {index > 0 && " "}
                <span style={{ display: "inline-block" }}>{phrase}</span>
              </Fragment>
            ))
          ) : (
            <span style={{ opacity: 0.45 }}>เร็ว ๆ นี้</span>
          )}
        </span>
      </figcaption>
    </figure>
  );
}
