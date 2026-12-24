"use client";

import {
  createElement,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { preloadEarlyWrapAssets, preloadWrapSlideAssets } from "@/lib/api/wrap";
import type { HouseTheme, KnownWrapSlide, WrapSlide } from "@/types/wrap";
import { DefaultSlideFallback } from "./DefaultSlideFallback";
import type { WrapSlideRegistry, WrapSlideRenderProps } from "./types";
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
import "./wrap-animations.css";

export interface WrapViewerProps {
  slides: ReadonlyArray<WrapSlide>;
  theme: HouseTheme;
  registry?: WrapSlideRegistry;
  slideDurationMs?: number;
  onClose?: () => void;
  onComplete?: () => void;
  onReplay?: () => void;
}

type SlideTransitionDirection = "none" | "up" | "next" | "prev";

const TRANSITION_DURATION_MS = 460;
const WHEEL_COOLDOWN_MS = 550;
const MAX_FRAME_DELTA_MS = 100;
const PROGRESS_STEP_PERCENT = 0.5;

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

function getEnterAnimationClass(
  direction: SlideTransitionDirection,
  reducedMotion: boolean,
): string {
  if (reducedMotion || direction === "none") return "";
  if (direction === "up") return "wrap-enter-up";
  if (direction === "prev") return "wrap-enter-prev";
  return "wrap-enter-next";
}

function resolveSlideComponent(
  registry: WrapSlideRegistry | undefined,
  slide: KnownWrapSlide,
): ComponentType<WrapSlideRenderProps<KnownWrapSlide>> {
  const registered = registry?.[slide.type];
  return (registered ?? DefaultSlideFallback) as ComponentType<
    WrapSlideRenderProps<KnownWrapSlide>
  >;
}

function findActiveScrollableContainer(
  target: EventTarget | null,
): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest<HTMLElement>("[data-scrollable='true']");
  if (!el) return null;
  return el.scrollHeight > el.clientHeight + 2 ? el : null;
}

interface MemoSlideHostProps {
  slide: KnownWrapSlide;
  registry?: WrapSlideRegistry;
  theme: HouseTheme;
  isActive: boolean;
  reducedMotion: boolean;
  onNext: () => void;
  onPrev: () => void;
  onReplay: () => void;
  onClose: () => void;
  onLockNavigation: (locked: boolean) => void;
}

/**
 * Memoized slide renderer so progress bar ticks never re-render the active slide.
 */
const MemoSlideHost = memo(function MemoSlideHost({
  slide,
  registry,
  theme,
  isActive,
  reducedMotion,
  onNext,
  onPrev,
  onReplay,
  onClose,
  onLockNavigation,
}: MemoSlideHostProps) {
  return createElement(resolveSlideComponent(registry, slide), {
    slide,
    theme,
    isActive,
    reducedMotion,
    onNext,
    onPrev,
    onReplay,
    onClose,
    onLockNavigation,
  });
});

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
  const [progressPercentState, setProgressPercentState] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [lockedSlideId, setLockedSlideId] = useState<string | null>(() =>
    renderableSlides[0]?.type === "staff_letter"
      ? renderableSlides[0].id
      : null,
  );
  const [outgoingSlide, setOutgoingSlide] = useState<KnownWrapSlide | null>(
    null,
  );
  const [transitionDirection, setTransitionDirection] =
    useState<SlideTransitionDirection>("none");

  const reducedMotion = usePrefersReducedMotion();
  const currentIndex = clampSlideIndex(rawIndex, total);
  const currentSlide = renderableSlides[currentIndex];
  // Forward taps, swipes and keys stop here: on the keepsake card, and on the
  // closing slide when nothing follows it.
  const isEndSlide =
    currentSlide?.type === "share_card" ||
    (currentSlide?.type === "closing" && currentIndex >= total - 1);
  const nextSlide = renderableSlides[currentIndex + 1];

  const isNavigationLocked =
    lockedSlideId !== null && lockedSlideId === currentSlide?.id;

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const elapsedRef = useRef(0);
  const lastReportedPercentRef = useRef(0);
  const pointerStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    pointerId: number;
  } | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const lastWheelAtRef = useRef<number>(0);
  const completedRef = useRef(false);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  // Move focus into dialog on mount and restore previous focus on unmount
  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialogRef.current?.focus();
    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  // Clean up pending timers on unmount
  useEffect(() => {
    return () => {
      clearHoldTimer();
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, [clearHoldTimer]);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      const clamped = clampSlideIndex(nextIndex, total);
      const prevSlide = renderableSlides[currentIndex] ?? null;

      if (clamped !== currentIndex && prevSlide && !reducedMotion) {
        const direction: SlideTransitionDirection =
          prevSlide.type === "cover" && clamped > currentIndex
            ? "up"
            : clamped > currentIndex
              ? "next"
              : "prev";
        // Skip outgoing snapshot when leaving staff_letter so local open state
        // never resets to the bright cream closed envelope during exit.
        setOutgoingSlide(prevSlide.type === "staff_letter" ? null : prevSlide);
        setTransitionDirection(direction);
        if (transitionTimerRef.current !== null) {
          window.clearTimeout(transitionTimerRef.current);
        }
        transitionTimerRef.current = window.setTimeout(() => {
          setOutgoingSlide(null);
          transitionTimerRef.current = null;
        }, TRANSITION_DURATION_MS);
      } else {
        setOutgoingSlide(null);
        setTransitionDirection("none");
      }

      elapsedRef.current = 0;
      lastReportedPercentRef.current = 0;
      setProgressPercentState(0);
      setRawIndex(clamped);
      setIsPaused(false);
      const targetSlide = renderableSlides[clamped];
      if (targetSlide?.type === "staff_letter") {
        setLockedSlideId(targetSlide.id);
      } else {
        setLockedSlideId(null);
      }
    },
    [currentIndex, reducedMotion, renderableSlides, total],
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
      elapsedRef.current = 0;
      lastReportedPercentRef.current = 0;
      setProgressPercentState(0);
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

  // Start the uploaded photos early so slow connections have them in time.
  useEffect(() => {
    preloadEarlyWrapAssets(slides);
  }, [slides]);

  // Preload next slide assets
  useEffect(() => {
    preloadWrapSlideAssets(nextSlide);
  }, [nextSlide]);

  // Auto-advance timer with clamped frame deltas, background-tab pause, and
  // clean termination on completion (no side effects inside state updaters).
  const autoAdvance = shouldAutoAdvanceSlide(currentSlide, {
    reducedMotion,
    isPaused,
    isNavigationLocked,
  });

  useEffect(() => {
    if (!autoAdvance) return;

    let rafId = 0;
    let cancelled = false;
    let lastTime = performance.now();

    const onVisibilityChange = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const tick = (now: number) => {
      if (cancelled) return;

      if (document.hidden) {
        lastTime = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const delta = Math.min(Math.max(0, now - lastTime), MAX_FRAME_DELTA_MS);
      lastTime = now;
      elapsedRef.current += delta;

      if (elapsedRef.current >= slideDurationMs) {
        elapsedRef.current = slideDurationMs;
        lastReportedPercentRef.current = 100;
        setProgressPercentState(100);
        // Stop requesting frames and invoke handleNext directly outside updaters
        handleNext();
        return;
      }

      const nextPercent = computeProgressPercent(
        elapsedRef.current,
        slideDurationMs,
      );
      if (
        nextPercent - lastReportedPercentRef.current >=
        PROGRESS_STEP_PERCENT
      ) {
        lastReportedPercentRef.current = nextPercent;
        setProgressPercentState(nextPercent);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [autoAdvance, currentIndex, handleNext, slideDurationMs]);

  // Keyboard navigation
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        handleClose();
        return;
      }

      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        handlePrev();
        return;
      }

      if (isNavigationLocked) return;

      if (event.key === " ") {
        if (
          event.target instanceof Element &&
          event.target.closest(
            "button, a, input, textarea, select, [role='button']",
          )
        ) {
          return;
        }
        if (isEndSlide) return;
        event.preventDefault();
        handleNext();
        return;
      }

      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        if (isEndSlide) return;
        event.preventDefault();
        handleNext();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isEndSlide, handleClose, handleNext, handlePrev, isNavigationLocked]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Ignore non-primary mouse buttons (e.g. right-click)
    if (event.pointerType === "mouse" && event.button !== 0) return;

    // Allow native scrolling inside scrollable slide regions (e.g. long letter)
    if (findActiveScrollableContainer(event.target)) return;

    const targetEl = event.target as HTMLElement;
    // Slide elements marked data-gesture-owner handle their own drags
    // (the memories photo stack).
    const isInteractiveControl =
      targetEl.closest("a, input, textarea, select") !== null ||
      targetEl.closest("[data-gesture-owner='true']") !== null ||
      (targetEl.closest("button") !== null &&
        targetEl.closest("[data-allow-swipe='true']") === null);
    if (isInteractiveControl) return;

    pointerStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      time: performance.now(),
      pointerId: event.pointerId,
    };

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without an active pointer.
    }

    clearHoldTimer();
    holdTimerRef.current = window.setTimeout(() => {
      setIsPaused(true);
    }, HOLD_PAUSE_THRESHOLD_MS);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    clearHoldTimer();
    const start = pointerStartRef.current;
    pointerStartRef.current = null;

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore synthetic events.
    }

    if (!start) {
      setIsPaused(false);
      return;
    }

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const elapsed = performance.now() - start.time;

    if (
      isPaused &&
      elapsed >= HOLD_PAUSE_THRESHOLD_MS &&
      Math.abs(dx) < 20 &&
      Math.abs(dy) < 20
    ) {
      setIsPaused(false);
      return;
    }
    setIsPaused(false);

    // Cover slide advances on swipe-up (gentle 24px flick) or tap
    if (currentSlide?.type === "cover") {
      if (dy < -24 || (Math.abs(dx) < 18 && Math.abs(dy) < 18)) {
        handleNext();
      }
      return;
    }

    // Horizontal or vertical swipe (back navigation is always allowed)
    const swipeThreshold = Math.min(SWIPE_THRESHOLD_PX, 28);
    if (Math.abs(dx) > swipeThreshold || Math.abs(dy) > swipeThreshold) {
      const isVertical = Math.abs(dy) > Math.abs(dx);
      const isBack = isVertical ? dy > swipeThreshold : dx > swipeThreshold;
      if (isBack) {
        handlePrev();
      } else if (!isNavigationLocked && !isEndSlide) {
        handleNext();
      }
      return;
    }

    // Tap left third = previous (always allowed); tap right two-thirds = next
    const rect = event.currentTarget.getBoundingClientRect();
    const relativeX = (event.clientX - rect.left) / rect.width;
    if (relativeX < 0.33) {
      handlePrev();
    } else if (!isNavigationLocked && !isEndSlide) {
      handleNext();
    }
  };

  const handlePointerCancel = () => {
    clearHoldTimer();
    pointerStartRef.current = null;
    setIsPaused(false);
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    const scrollable = findActiveScrollableContainer(event.target);
    if (scrollable) {
      const canScrollDown =
        scrollable.scrollTop + scrollable.clientHeight <
        scrollable.scrollHeight - 2;
      const canScrollUp = scrollable.scrollTop > 2;
      if (
        (event.deltaY > 0 && canScrollDown) ||
        (event.deltaY < 0 && canScrollUp)
      ) {
        return;
      }
    }

    const now = performance.now();
    if (now - lastWheelAtRef.current < WHEEL_COOLDOWN_MS) return;

    const absX = Math.abs(event.deltaX);
    const absY = Math.abs(event.deltaY);
    if (absX < 24 && absY < 24) return;

    const primaryDelta = absY >= absX ? event.deltaY : event.deltaX;

    if (currentSlide?.type === "cover") {
      lastWheelAtRef.current = now;
      handleNext();
      return;
    }

    if (primaryDelta < 0) {
      lastWheelAtRef.current = now;
      handlePrev();
    } else if (!isNavigationLocked && !isEndSlide) {
      lastWheelAtRef.current = now;
      handleNext();
    }
  };

  if (total === 0 || !currentSlide) {
    return (
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Larngear 26 Wrap"
        tabIndex={-1}
        className="flex min-h-dvh items-center justify-center p-6 text-center focus:outline-none"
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

  const enterAnimClass = getEnterAnimationClass(
    transitionDirection,
    reducedMotion,
  );
  const progressPercent =
    currentSlide.type === "closing" ||
    currentSlide.type === "share_card" ||
    (currentSlide.type === "staff_letter" && !isNavigationLocked) ||
    reducedMotion
      ? 100
      : currentSlide.type === "cover"
        ? 0
        : progressPercentState;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Larngear 26 Wrap"
      tabIndex={-1}
      className="fixed inset-0 z-40 flex items-center justify-center select-none focus:outline-none sm:p-4"
      style={{ backgroundColor: "#060714" }}
    >
      {/* touch-callout: on iPhone, holding a picture to pause must not open the
          "save image" menu, which also cancels the swipe. */}
      <div
        className="relative h-dvh w-full touch-none overflow-hidden [-webkit-touch-callout:none] sm:h-[min(92dvh,874px)] sm:w-[min(402px,calc(92dvh*402/874))] sm:rounded-3xl sm:shadow-2xl"
        style={{
          backgroundColor: theme.background,
          color: theme.text,
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onWheel={handleWheel}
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
            className="absolute top-8 right-4 z-30 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-black/25 text-white/90 backdrop-blur-xs transition hover:bg-black/40 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            ✕
          </button>
        )}

        <div className="relative h-full w-full overflow-hidden">
          {outgoingSlide && (
            <div
              key={`out-${outgoingSlide.id}`}
              className="wrap-exit-dim pointer-events-none absolute inset-0 z-0"
              aria-hidden
            >
              <MemoSlideHost
                slide={outgoingSlide}
                registry={registry}
                theme={theme}
                isActive={false}
                reducedMotion
                onNext={() => {}}
                onPrev={() => {}}
                onReplay={() => {}}
                onClose={() => {}}
                onLockNavigation={() => {}}
              />
            </div>
          )}

          <div
            key={currentSlide.id}
            className={`relative z-10 h-full w-full ${enterAnimClass}`}
          >
            <MemoSlideHost
              slide={currentSlide}
              registry={registry}
              theme={theme}
              isActive
              reducedMotion={reducedMotion}
              onNext={handleNext}
              onPrev={handlePrev}
              onReplay={handleReplay}
              onClose={handleClose}
              onLockNavigation={handleLockNavigation}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
