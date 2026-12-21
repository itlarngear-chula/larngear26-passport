"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { HouseTheme } from "@/types/wrap";

export const WRAP_DESIGN_WIDTH = 402;
export const WRAP_DESIGN_HEIGHT = 736;

/**
 * Figma Wrap primary dark navy canvas color (#292d60), shared across slides
 * 1, 3, 4, 5, 6 (open), and 7.
 */
export const WRAP_NAVY_BG = "#292d60";

/**
 * Maps each of the 8 official house keys to a CSS hue/saturation adjustment
 * starting from the Figma pink (#FCCDEB) base graphics so House 8 (Baboon)
 * renders naturally pink and Houses 1-7 shift cleanly to their official colors.
 */
export function getHouseGraphicFilter(houseKey: string): string | undefined {
  switch (houseKey.trim().toLowerCase()) {
    case "basil":
    case "house-1":
      return "hue-rotate(-195deg) saturate(1.15) brightness(1.08)";
    case "bazooka":
    case "house-2":
      return "hue-rotate(28deg) saturate(1.3) brightness(1.06)";
    case "bamee":
    case "house-3":
      return "hue-rotate(72deg) saturate(1.3) brightness(1.06)";
    case "banana":
    case "house-4":
      return "hue-rotate(96deg) saturate(1.25) brightness(1.08)";
    case "babylon":
    case "house-5":
      return "hue-rotate(-128deg) saturate(1.2) brightness(1.1)";
    case "bartender":
    case "house-6":
      return "hue-rotate(18deg) saturate(1.25) brightness(1.05)";
    case "baroque":
    case "house-7":
      return "hue-rotate(-142deg) saturate(1.25) brightness(1.06)";
    case "baboon":
    case "house-8":
      return undefined;
    default:
      return undefined;
  }
}

export function getHouseAccentColor(
  theme: HouseTheme,
  _variant: "pink" | "soft" = "pink",
): string {
  void _variant;
  return theme.accentPrimary;
}

interface WrapCanvasProps {
  backgroundColor: string;
  children: ReactNode;
  ariaLabel?: string;
}

/**
 * Scales the exact 402x736 Figma slide artboard proportionally to fill any
 * portrait mobile viewport or desktop phone frame without clipping or distortion.
 * Uses `overflow: clip`, not `hidden`: art that bleeds past the edge (the
 * closed envelope button) must not let focus scroll the canvas sideways.
 */
export function WrapCanvas({
  backgroundColor,
  children,
  ariaLabel,
}: WrapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const update = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      const nextScale = Math.min(
        width / WRAP_DESIGN_WIDTH,
        height / WRAP_DESIGN_HEIGHT,
      );
      setScale(nextScale);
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
      className="relative h-full w-full overflow-clip"
      style={{ backgroundColor }}
    >
      <div
        className="absolute top-1/2 left-1/2 origin-center"
        style={{
          width: `${WRAP_DESIGN_WIDTH}px`,
          height: `${WRAP_DESIGN_HEIGHT}px`,
          transform: `translate(-50%, -50%) scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
