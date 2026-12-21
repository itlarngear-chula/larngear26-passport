/* eslint-disable @next/next/no-img-element */
"use client";

import { Lock } from "lucide-react";
import { useState, type CSSProperties, type PointerEvent } from "react";
import "./badge-medal.css";
import { medalColor, waxShape } from "./medal-colors";

export interface BadgeMedalProps {
  abbreviation: string;
  badgeImage: string | null;
  earned: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-14 w-14",
  md: "h-16 w-16",
  lg: "h-28 w-28",
} as const;

const LOCK_CLASSES = { sm: "h-5 w-5", md: "h-6 w-6", lg: "h-10 w-10" } as const;

const DEFAULT_BADGE_IMAGE = "/images/badges/badge-icon.png";

/** How far the medal turns at its edge, in degrees. */
const MAX_TILT = 18;

type Tilt = { x: number; y: number };

/** Where the pointer is on the medal, from -0.5 to 0.5 on each axis. */
function pointerTilt(event: PointerEvent<HTMLDivElement>): Tilt {
  const box = event.currentTarget.getBoundingClientRect();
  return {
    x: (event.clientX - box.left) / box.width - 0.5,
    y: (event.clientY - box.top) / box.height - 0.5,
  };
}

function tiltStyle(tilt: Tilt | null): CSSProperties {
  if (!tilt) return {};
  return {
    "--medal-tilt": `rotateX(${(-tilt.y * MAX_TILT).toFixed(1)}deg) rotateY(${(tilt.x * MAX_TILT).toFixed(1)}deg) scale(1.06)`,
    "--sheen-x": `${Math.round(50 + tilt.x * 60)}%`,
    "--sheen-y": `${Math.round(50 + tilt.y * 60)}%`,
  } as CSSProperties;
}

export function BadgeMedal({
  abbreviation,
  badgeImage,
  earned,
  size = "md",
  className = "",
}: BadgeMedalProps) {
  const [tilt, setTilt] = useState<Tilt | null>(null);
  const dim = SIZE_CLASSES[size];

  if (!earned) {
    return (
      <div className={`badge-medal-float shrink-0 ${className}`}>
        <div
          className={`badge-medal-locked ${dim}`}
          style={{ "--wax-shape": waxShape(abbreviation) } as CSSProperties}
          aria-hidden="true"
        >
          <div className="badge-medal-face">
            <Lock className={LOCK_CLASSES[size]} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`badge-medal-float shrink-0 ${className}`}>
      <div
        className={`badge-medal ${dim}`}
        style={
          {
            "--medal-color": medalColor(badgeImage),
            "--wax-shape": waxShape(abbreviation),
            ...tiltStyle(tilt),
          } as CSSProperties
        }
        onPointerMove={(event) => setTilt(pointerTilt(event))}
        onPointerLeave={() => setTilt(null)}
        onPointerCancel={() => setTilt(null)}
      >
        <div className="badge-medal-face">
          <img
            src={badgeImage ?? DEFAULT_BADGE_IMAGE}
            alt={abbreviation}
            loading="lazy"
          />
        </div>
        <div aria-hidden="true" className="badge-medal-sheen" />
      </div>
    </div>
  );
}
