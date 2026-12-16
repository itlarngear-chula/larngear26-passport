"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { preloadWrapSlideAssets } from "@/lib/api/wrap";
import type { HouseTheme, WrapSlide } from "@/types/wrap";
import { DefaultSlideFallback } from "./DefaultSlideFallback";
import type { WrapSlideRegistry } from "./types";
import { WrapProgressBar } from "./WrapProgressBar";
import {
  DEFAULT_SLIDE_DURATION_MS,
  HOLD_PAUSE_THRESHOLD_MS,
  SWIPE_THRESHOLD_PX,
  clampSlideIndex,
  computeProgressPercent,
  resolveViewerSlides,
  shouldAutoAdvanceSlide,
} from "./viewer-logic";

export interface WrapViewerProps {
  slides: ReadonlyArray<WrapSlide>;
  theme: HouseTheme;
  registry?: WrapSlideRegistry;
  slideDurationMs?: number;
  onClose?: () => void;
  onComplete?: () => void;
  onReplay?: () => void;
}

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
  );
}

/**
 * Reusable full-screen portrait story shell (IT-04-FE-02).
 * Performs zero data fetching; renders any list of slides through the registry.
 */
export function WrapViewer({
  slides,
  theme,
  registry,
  slideDurationMs = DEFAULT_SLIDE_DURATION_MS,
  onClose,
  onComplete,
  onReplay,
}: WrapViewerProps) {
  const renderableSlides = useMemo(
    () => resolveViewerSlides(slides, registry),
    [slides, registry],
  );
  const total = renderableSlides.length;

  const [rawIndex, setRawIndex] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [lockedSlideId, setLockedSlideId] = useState<string | null>(null);

  const reducedMotion = usePrefersReducedMotion();
  const currentIndex = clampSlideIndex(rawIndex, total);
  const currentSlide = renderableSlides[currentIndex];
  const nextSlide = renderableSlides[currentIndex + 1];

  const isNavigationLocked =
    currentSlide?.type === "staff_letter" && lockedSlideId === currentSlide.id;

  const pointerStartRef = useRef<{
    x: number;
    y: number;
    time: number;
  } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      const clamped = clampSlideIndex(nextIndex, total);
      setRawIndex(clamped);
      setElapsedMs(0);
      setIsPaused(false);
      const targetSlide = renderableSlides[clamped];
      if (targetSlide?.type === "staff_letter") {
        setLockedSlideId(targetSlide.id);
      } else {
        setLockedSlideId(null);
      }
    },
    [renderableSlides, total],
  );

  const handleNext = useCallback(() => {
    if (currentIndex + 1 < total) {
      goToIndex(currentIndex + 1);
    } else if (!completedRef.current) {
      completedRef.current = true;
      onComplete?.();
    }
  }, [currentIndex, goToIndex, onComplete, total]);

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      goToIndex(currentIndex - 1);
    } else {
      setElapsedMs(0);
    }
  }, [currentIndex, goToIndex]);

  const handleReplay = useCallback(() => {
    completedRef.current = false;
    goToIndex(0);
    onReplay?.();
  }, [goToIndex, onReplay]);

  const handleClose = useCallback(() => {
    onClose?.();
  }, [onClose]);

  const handleLockNavigation = useCallback(
    (locked: boolean) => {
      if (!currentSlide) return;
      setLockedSlideId(locked ? currentSlide.id : null);
    },
    [currentSlide],
  );

  // Preload next slide assets
  useEffect(() => {
    preloadWrapSlideAssets(nextSlide);
  }, [nextSlide]);

  // Auto-advance timer
  const autoAdvance = shouldAutoAdvanceSlide(currentSlide, {
    reducedMotion,
    isPaused,
    isNavigationLocked,
  });

  useEffect(() => {
    if (!autoAdvance) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const delta = now - lastTime;
      lastTime = now;
      setElapsedMs((prev) => {
        const next = prev + delta;
        if (next >= slideDurationMs) {
          queueMicrotask(() => handleNext());
          return slideDurationMs;
        }
        return next;
      });
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [autoAdvance, handleNext, slideDurationMs]);

  // Keyboard navigation
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        handleClose();
        return;
      }
      if (isNavigationLocked) return;

      if (
        event.key === "ArrowRight" ||
        event.key === "ArrowDown" ||
        event.key === " "
      ) {
        if (currentSlide?.type === "closing") return;
        event.preventDefault();
        handleNext();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        handlePrev();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    currentSlide?.type,
    handleClose,
    handleNext,
    handlePrev,
    isNavigationLocked,
  ]);

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button, a, input")) return;
    pointerStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
    };
    clearHoldTimer();
    holdTimerRef.current = window.setTimeout(() => {
      setIsPaused(true);
    }, HOLD_PAUSE_THRESHOLD_MS);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    clearHoldTimer();
    const start = pointerStartRef.current;
    pointerStartRef.current = null;

    if (!start) {
      setIsPaused(false);
      return;
    }

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const elapsed = performance.now() - start.time;

    if (isPaused && elapsed >= HOLD_PAUSE_THRESHOLD_MS) {
      setIsPaused(false);
      return;
    }
    setIsPaused(false);

    if (isNavigationLocked) return;

    // Cover slide starts with swipe-up (or tap anywhere)
    if (currentSlide?.type === "cover") {
      if (
        dy < -SWIPE_THRESHOLD_PX ||
        (Math.abs(dx) < 16 && Math.abs(dy) < 16)
      ) {
        handleNext();
      }
      return;
    }

    // Horizontal or vertical swipe
    if (
      Math.abs(dx) > SWIPE_THRESHOLD_PX ||
      Math.abs(dy) > SWIPE_THRESHOLD_PX
    ) {
      if (dx < -SWIPE_THRESHOLD_PX || dy < -SWIPE_THRESHOLD_PX) {
        if (currentSlide?.type !== "closing") handleNext();
      } else if (dx > SWIPE_THRESHOLD_PX || dy > SWIPE_THRESHOLD_PX) {
        handlePrev();
      }
      return;
    }

    // Tap left third = previous; tap right two-thirds = next (disabled on closing)
    if (currentSlide?.type === "closing") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relativeX = (event.clientX - rect.left) / rect.width;
    if (relativeX < 0.33) {
      handlePrev();
    } else {
      handleNext();
    }
  };

  const handlePointerCancel = () => {
    clearHoldTimer();
    pointerStartRef.current = null;
    setIsPaused(false);
  };

  if (total === 0 || !currentSlide) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center p-6 text-center"
        style={{ backgroundColor: theme.background, color: theme.text }}
      >
        <div className="max-w-sm space-y-4">
          <p className="text-th-h2">ยังไม่มีเรื่องราวที่จะแสดง</p>
          {onClose && (
            <button
              type="button"
              onClick={handleClose}
              className="text-button rounded-full bg-white/15 px-6 py-2.5 font-medium"
            >
              กลับหน้าหลัก
            </button>
          )}
        </div>
      </div>
    );
  }

  const SlideRenderer = registry?.[currentSlide.type] ?? DefaultSlideFallback;
  const progressPercent =
    currentSlide.type === "closing" || reducedMotion
      ? 100
      : currentSlide.type === "cover"
        ? 0
        : computeProgressPercent(elapsedMs, slideDurationMs);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center select-none sm:p-4"
      style={{ backgroundColor: "#060714" }}
    >
      <div
        className="relative h-dvh w-full overflow-hidden sm:aspect-[402/874] sm:h-auto sm:max-h-[92dvh] sm:w-auto sm:max-w-[402px] sm:rounded-3xl sm:shadow-2xl"
        style={{
          backgroundColor: theme.background,
          color: theme.text,
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        <WrapProgressBar
          total={total}
          currentIndex={currentIndex}
          progressPercent={progressPercent}
          accentColor={theme.accentPrimary}
        />

        {onClose && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleClose();
            }}
            aria-label="ปิด Wrap"
            className="absolute top-8 right-4 z-30 flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-white/90 backdrop-blur-xs transition hover:bg-black/40"
          >
            ✕
          </button>
        )}

        <div className="h-full w-full">
          <SlideRenderer
            key={currentSlide.id}
            slide={currentSlide}
            theme={theme}
            isActive
            reducedMotion={reducedMotion}
            onNext={handleNext}
            onReplay={handleReplay}
            onClose={handleClose}
            onLockNavigation={handleLockNavigation}
          />
        </div>
      </div>
    </div>
  );
}
