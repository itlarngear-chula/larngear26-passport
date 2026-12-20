"use client";

import { Playfair_Display_SC } from "next/font/google";
import { useId, type CSSProperties } from "react";
import { BadgeMedal } from "./BadgeMedal";
import { medalColor } from "./medal-colors";

// Only the scan stamp uses this face, so other pages do not load it.
const stampFont = Playfair_Display_SC({
  weight: "900",
  subsets: ["latin"],
  display: "swap",
});

export interface BadgeStampRingProps {
  boothNumber: number;
  badgeImage: string | null;
  alt: string;
  size?: "md" | "lg";
  animate?: boolean;
}

/** The stamp is drawn at 240 by 250 and scaled down for the smaller size. */
const STAMP_WIDTH = 240;
const STAMP_HEIGHT = 250;
const SCALE = { md: 0.56, lg: 1 } as const;

const INK = "#0b1438";
const MAIN = "var(--stamp-main)";
const DARK = "color-mix(in srgb, var(--stamp-main) 70%, #0b1438)";
const DEEP = "color-mix(in srgb, var(--stamp-main) 55%, #0b1438)";
const LIGHT = "color-mix(in srgb, var(--stamp-main) 50%, #ffffff)";

/**
 * The badge a camper just scanned: the art pressed into a wax seal in the
 * department's colour, LARNGEAR PASSPORT curved over the top and the booth
 * number on a cloth banner under it.
 */
export function BadgeStampRing({
  boothNumber,
  badgeImage,
  alt,
  size = "lg",
  animate = false,
}: BadgeStampRingProps) {
  const id = useId();
  const arcId = `${id}-arc`;
  const bannerId = `${id}-banner`;
  const padded = String(boothNumber).padStart(2, "0");
  const scale = SCALE[size];

  return (
    <div
      className={`relative shrink-0 ${animate ? "badge-stamp-pop" : ""}`}
      style={
        {
          width: STAMP_WIDTH * scale,
          height: STAMP_HEIGHT * scale,
          "--stamp-main": medalColor(badgeImage),
        } as CSSProperties
      }
    >
      <div
        className="absolute top-0 left-0"
        style={{
          width: STAMP_WIDTH,
          height: STAMP_HEIGHT,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <svg
          viewBox={`0 0 ${STAMP_WIDTH} ${STAMP_HEIGHT}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <path id={arcId} d="M22,130 A98,98 0 0,1 218,130" />
            <path
              id={bannerId}
              d="M54,230 C74,224 92,232 110,231 C130,230 150,219 172,219 C180,219 186,221 190,223"
            />
          </defs>

          <g opacity="0.55">
            <path
              d="M16,107 Q17.5,110.5 21,112 Q17.5,113.5 16,117 Q14.5,113.5 11,112 Q14.5,110.5 16,107Z"
              fill="#f6e94f"
            />
            <path
              d="M224,60 Q225.2,62.8 228,64 Q225.2,65.2 224,68 Q222.8,65.2 220,64 Q222.8,62.8 224,60Z"
              fill="#dbbcf5"
            />
            <path
              d="M222,173.5 Q223.35,176.65 226.5,178 Q223.35,179.35 222,182.5 Q220.65,179.35 217.5,178 Q220.65,176.65 222,173.5Z"
              fill="#8fd2ec"
            />
          </g>

          <text
            fill="#f3e2b0"
            fontFamily={stampFont.style.fontFamily}
            fontSize="16"
            fontWeight="900"
            letterSpacing="1.8"
            stroke={INK}
            strokeWidth="3"
            strokeLinejoin="round"
            paintOrder="stroke"
            style={{ filter: "drop-shadow(0 1px 0 rgba(0,0,0,0.5))" }}
          >
            <textPath href={`#${arcId}`} startOffset="50%" textAnchor="middle">
              LARNGEAR PASSPORT
            </textPath>
          </text>

          <g transform="translate(0,-10)" strokeLinejoin="round">
            {/* Back ends, drawn first so the band folds over them. */}
            <path
              d="M47,214 C38,216 26,217 13,220 C19,226 23,231 25,236 C20,242 15,248 9,255 C22,254 34,252 45,249 Z"
              style={{ fill: DARK }}
              stroke={INK}
              strokeWidth="2.2"
            />
            <path
              d="M193,212 C202,214 214,215 228,218 C221,224 217,229 215,234 C220,240 225,246 231,253 C218,252 206,250 195,247 Z"
              style={{ fill: DARK }}
              stroke={INK}
              strokeWidth="2.2"
            />
            <path
              d="M20,243 L27,239 M17,249 L26,244 M32,246 L38,243 M214,241 L221,245 M218,236 L225,240 M204,243 L210,246"
              style={{ stroke: DEEP }}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            {/* Folds where the band tucks behind. */}
            <path
              d="M45,236 L45,249 L56,242 Z"
              style={{ fill: DEEP }}
              stroke={INK}
              strokeWidth="2"
            />
            <path
              d="M195,234 L195,247 L184,240 Z"
              style={{ fill: DEEP }}
              stroke={INK}
              strokeWidth="2"
            />
            {/* The band, with a soft wave like cloth. */}
            <path
              d="M44,210 C66,203 88,214 108,213 C130,212 150,200 172,201 C182,201 190,204 196,207 L196,234 C188,231 180,228 172,228 C150,228 130,240 108,240 C88,241 66,230 44,236 Z"
              style={{ fill: MAIN }}
              stroke={INK}
              strokeWidth="2.4"
            />
            <path
              d="M52,214 C70,209 88,218 106,217 M138,207 C150,204 160,203 170,204"
              fill="none"
              style={{ stroke: LIGHT }}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M58,233 C70,230 80,232 90,235 M150,231 C160,229 170,228 180,229"
              fill="none"
              style={{ stroke: DARK }}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <text
              fill="#feffed"
              fontFamily={stampFont.style.fontFamily}
              fontSize="13.5"
              fontWeight="900"
              letterSpacing="1.6"
            >
              <textPath
                href={`#${bannerId}`}
                startOffset="50%"
                textAnchor="middle"
              >
                {`BADGE NO. ${padded}`}
              </textPath>
            </text>
          </g>
        </svg>

        {/* The seal is centred on the arc, at (120, 118). */}
        <div className="absolute inset-x-0 top-[52px] flex justify-center">
          <BadgeMedal
            abbreviation={alt}
            badgeImage={badgeImage}
            earned
            size="lg"
          />
        </div>
      </div>
    </div>
  );
}
