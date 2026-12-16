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
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedValue(Math.round(safeTarget * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [durationMs, isActive, reducedMotion, safeTarget]);

  if (reducedMotion || !isActive || safeTarget === 0) return safeTarget;
  return animatedValue;
}
