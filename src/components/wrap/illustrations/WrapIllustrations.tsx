"use client";

import type { HouseTheme } from "@/types/wrap";

interface IllustrationProps {
  theme: HouseTheme;
  className?: string;
}

export function RibbonPathSvg({ theme, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 360 520" fill="none" aria-hidden className={className}>
      <defs>
        <linearGradient id="lg-ribbon-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={theme.accentSecondary} />
          <stop offset="100%" stopColor={theme.accentPrimary} />
        </linearGradient>
      </defs>
      <path
        d="M95 16 C 210 68, 45 148, 165 215 C 285 282, 65 345, 250 430 C 310 458, 330 485, 340 510"
        stroke="url(#lg-ribbon-grad)"
        strokeWidth="26"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M120 42 l6 -14 l6 14 l14 6 l-14 6 l-6 14 l-6 -14 l-14 -6 z"
        fill="#FEFFED"
      />
      <path
        d="M275 305 l8 -18 l8 18 l18 8 l-18 8 l-8 18 l-8 -18 l-18 -8 z"
        fill="#FEFFED"
      />
      <path
        d="M72 248 l5 -11 l5 11 l11 5 l-11 5 l-5 11 l-5 -11 l-11 -5 z"
        fill={theme.accentPrimary}
      />
    </svg>
  );
}

export function BadgesClusterSvg({ theme, className }: IllustrationProps) {
  const badges = [
    { x: 32, y: 58, fill: theme.accentPrimary, rotate: -10 },
    { x: 132, y: 18, fill: theme.accentSecondary, rotate: 0 },
    { x: 232, y: 62, fill: "#CBF4EC", rotate: 10 },
  ];

  return (
    <svg viewBox="0 0 360 220" fill="none" aria-hidden className={className}>
      {badges.map((b, i) => (
        <g
          key={i}
          transform={`translate(${b.x}, ${b.y}) rotate(${b.rotate} 48 56)`}
        >
          <path
            d="M26 96 L14 148 L42 134 L50 152 L56 96 Z"
            fill={b.fill}
            opacity="0.8"
          />
          <path
            d="M70 96 L82 148 L54 134 L46 152 L40 96 Z"
            fill={b.fill}
            opacity="0.65"
          />
          <polygon
            points="48,6 88,28 88,76 48,98 8,76 8,28"
            fill={b.fill}
            stroke="#FEFFED"
            strokeWidth="4"
          />
          <path
            d="M48 30 l5 14 l14 5 l-14 5 l-5 14 l-5 -14 l-14 -5 l14 -5 z"
            fill="#FEFFED"
          />
        </g>
      ))}
    </svg>
  );
}

export function TrophyRibbonSvg({ theme, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 360 280" fill="none" aria-hidden className={className}>
      <defs>
        <linearGradient id="lg-trophy-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={theme.gradientFrom} />
          <stop offset="100%" stopColor={theme.gradientTo} />
        </linearGradient>
      </defs>
      {/* Diagonal glowing ribbon behind trophy */}
      <path
        d="M-20 215 L380 45 L380 115 L-20 275 Z"
        fill="url(#lg-trophy-grad)"
        opacity="0.35"
      />
      {/* Trophy handles */}
      <path
        d="M116 68 C 72 68, 72 136, 124 140"
        stroke={theme.accentSecondary}
        strokeWidth="12"
        strokeLinecap="round"
      />
      <path
        d="M244 68 C 288 68, 288 136, 236 140"
        stroke={theme.accentPrimary}
        strokeWidth="12"
        strokeLinecap="round"
      />
      {/* Trophy cup */}
      <path
        d="M112 52 H248 L234 146 C 228 176, 206 192, 180 192 C 154 192, 132 176, 126 146 Z"
        fill="url(#lg-trophy-grad)"
        stroke="#FEFFED"
        strokeWidth="4"
      />
      {/* Stem & base */}
      <rect
        x="166"
        y="192"
        width="28"
        height="34"
        rx="6"
        fill={theme.accentSecondary}
      />
      <rect
        x="130"
        y="224"
        width="100"
        height="22"
        rx="10"
        fill={theme.accentPrimary}
      />
      {/* Center star sparkle */}
      <path
        d="M180 76 l10 26 l26 10 l-26 10 l-10 26 l-10 -26 l-26 -10 l26 -10 z"
        fill="#FEFFED"
      />
    </svg>
  );
}

export function ChristmasTreeSvg({ theme, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 240 380" fill="none" aria-hidden className={className}>
      {/* Tree trunk */}
      <rect x="96" y="318" width="48" height="44" rx="8" fill="#7C4D2B" />
      {/* Tree tiers */}
      <polygon points="120,46 42,158 198,158" fill="#2FA35B" />
      <polygon points="120,108 26,236 214,236" fill="#258C4C" />
      <polygon points="120,174 12,324 228,324" fill="#1D753E" />
      {/* Top star */}
      <path
        d="M120 12 l9 22 l23 2 l-18 15 l6 23 l-20 -12 l-20 12 l6 -23 l-18 -15 l23 -2 z"
        fill="#F9EB4C"
      />
      {/* Hanging letter cards & ornaments */}
      <rect
        x="76"
        y="176"
        width="34"
        height="26"
        rx="4"
        transform="rotate(-8 76 176)"
        fill="#FEFFED"
      />
      <rect
        x="128"
        y="224"
        width="38"
        height="28"
        rx="4"
        transform="rotate(6 128 224)"
        fill={theme.accentPrimary}
      />
      <circle cx="152" cy="146" r="10" fill={theme.accentSecondary} />
      <circle cx="84" cy="268" r="11" fill="#F43F5E" />
      <circle cx="176" cy="292" r="10" fill="#F9EB4C" />
      <circle cx="118" cy="126" r="8" fill={theme.accentPrimary} />
    </svg>
  );
}

export function EnvelopeClosedSvg({ theme, className }: IllustrationProps) {
  return (
    <svg viewBox="0 0 320 220" fill="none" aria-hidden className={className}>
      <defs>
        <linearGradient id="lg-env-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={theme.accentSecondary} />
          <stop offset="100%" stopColor={theme.accentPrimary} />
        </linearGradient>
      </defs>
      <rect
        x="14"
        y="22"
        width="292"
        height="180"
        rx="20"
        fill="url(#lg-env-grad)"
        stroke="#FEFFED"
        strokeWidth="4"
      />
      <path
        d="M20 34 L160 128 L300 34"
        stroke="#FEFFED"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="160" cy="126" r="16" fill="#FEFFED" />
      <path
        d="M160 117 l3 6 l6 3 l-6 3 l-3 6 l-3 -6 l-6 -3 l6 -3 z"
        fill={theme.background}
      />
    </svg>
  );
}

export function ConstellationSvg({ theme, className }: IllustrationProps) {
  const stars = [
    { x: 34, y: 92 },
    { x: 78, y: 46 },
    { x: 122, y: 108 },
    { x: 164, y: 38 },
    { x: 206, y: 94 },
    { x: 248, y: 42 },
    { x: 292, y: 96 },
    { x: 330, y: 54 },
  ];

  const polylinePoints = stars.map((s) => `${s.x},${s.y}`).join(" ");

  return (
    <svg viewBox="0 0 364 150" fill="none" aria-hidden className={className}>
      <polyline
        points={polylinePoints}
        stroke={theme.accentSecondary}
        strokeWidth="2"
        strokeDasharray="4 6"
        opacity="0.75"
      />
      {stars.map((s, idx) => (
        <g key={idx} transform={`translate(${s.x}, ${s.y})`}>
          <circle
            r="11"
            fill={idx % 2 === 0 ? theme.accentPrimary : theme.accentSecondary}
            opacity="0.28"
          />
          <path
            d="M0 -8 L2.5 -2.5 L8 0 L2.5 2.5 L0 8 L-2.5 2.5 L-8 0 L-2.5 -2.5 Z"
            fill="#FEFFED"
          />
        </g>
      ))}
    </svg>
  );
}
