"use client";

import { useEffect, useState } from "react";

/**
 * Lightweight count-up animation using requestAnimationFrame.
 * Respects `prefers-reduced-motion` by returning `target` immediately with zero
 * synchronous setState inside effects.
 */
export function useCountUp(
  target: number,
  isActive: boolean,
  reducedMotion: boolean,
  durationMs = 900,
  /** Waits this long before counting, e.g. until the number pops in. */
  delayMs = 0,
): number {
  const safeTarget = Number.isFinite(target)
    ? Math.max(0, Math.trunc(target))
    : 0;
  const [animatedValue, setAnimatedValue] = useState(
    reducedMotion || !isActive ? safeTarget : 0,
  );

  useEffect(() => {
    if (reducedMotion || !isActive || safeTarget === 0) return;

    let rafId = 0;
    let start = 0;

    const step = (now: number) => {
      if (!start) start = now;
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedValue(Math.round(safeTarget * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    const timeoutId = window.setTimeout(() => {
      rafId = window.requestAnimationFrame(step);
    }, delayMs);
    return () => {
      window.clearTimeout(timeoutId);
      window.cancelAnimationFrame(rafId);
    };
  }, [delayMs, durationMs, isActive, reducedMotion, safeTarget]);

  if (reducedMotion || !isActive || safeTarget === 0) return safeTarget;
  return animatedValue;
}
