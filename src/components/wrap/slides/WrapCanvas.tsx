"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { WRAP_FONT, WRAP_FONT_VARIABLES } from "./wrap-fonts";
import "./wrap-slides.css";

export const WRAP_DESIGN_WIDTH = 402;
export const WRAP_DESIGN_HEIGHT = 874;

/** Palette of the "Larngear Wrap 26" design. */
export const WRAP_COLORS = {
  midnight: "#081738",
  indigo: "#171B4A",
  navy: "#292D60",
  royal: "#3F3F95",
  ink: "#07274D",
  cream: "#FEFFED",
  lavender: "#DBBCF5",
  pink: "#FCACC9",
  blush: "#FDD3EB",
  mint: "#8EFDEA",
  lemon: "#F9EB4C",
  butter: "#FFEBA3",
  sand: "#FFF1D4",
} as const;

interface WrapCanvasProps {
  /** Any CSS background (solid color or gradient). */
  background: string;
  children: ReactNode;
  ariaLabel?: string;
  /** Drawn behind the artboard, filling the bars beside it on short screens. */
  backdrop?: ReactNode;
  /** Default text color of the artboard. */
  color?: string;
  /** Turns every looping and entrance animation off. */
  reducedMotion?: boolean;
}

/**
 * Scales the 402x874 design artboard to fit the viewer without clipping or
 * distortion, and provides the Wrap fonts and motion classes to its slide.
 * Phones with browser bars are shorter than the design, which leaves room at
 * the sides: the artboard itself does not clip, so its art runs on to the edge
 * of the screen. The container clips there instead.
 * Uses `overflow: clip`, not `hidden`: art that bleeds past the edge (the
 * closed envelope button) must not let focus scroll the canvas sideways.
 */
export function WrapCanvas({
  background,
  backdrop,
  children,
  ariaLabel,
  color = WRAP_COLORS.cream,
  reducedMotion = false,
}: WrapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const update = () => {
      // Layout size, not getBoundingClientRect: the viewer scales a slide while
      // it enters, and measuring then would leave the artboard too small.
      const { clientWidth: width, clientHeight: height } = el;
      if (width <= 0 || height <= 0) return;
      setScale(
        Math.min(width / WRAP_DESIGN_WIDTH, height / WRAP_DESIGN_HEIGHT),
      );
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel}
      className={`wr-motion relative h-full w-full overflow-clip ${WRAP_FONT_VARIABLES} ${reducedMotion ? "wr-still" : ""}`}
      style={{ background }}
    >
      {backdrop}
      <div
        className="absolute top-1/2 left-1/2 origin-center"
        style={{
          width: `${WRAP_DESIGN_WIDTH}px`,
          height: `${WRAP_DESIGN_HEIGHT}px`,
          transform: `translate(-50%, -50%) scale(${scale})`,
          color,
          fontFamily: WRAP_FONT.kanit,
          fontWeight: 300,
        }}
      >
        {children}
      </div>
    </div>
  );
}
