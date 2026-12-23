"use client";

interface WrapProgressBarProps {
  total: number;
  currentIndex: number;
  /** 0..100 progress for the active slide. */
  progressPercent: number;
  /** Kept for callers; the Wrap 26 design uses cream bars for every house. */
  accentColor?: string;
}

export function WrapProgressBar({
  total,
  currentIndex,
  progressPercent,
}: WrapProgressBarProps) {
  if (total <= 0) return null;

  return (
    <div
      className="pointer-events-none absolute inset-x-4 top-4 z-30 flex gap-[3px]"
      role="progressbar"
      aria-label="ความคืบหน้าเรื่องราว"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={currentIndex + 1}
    >
      {Array.from({ length: total }, (_, index) => {
        const fill =
          index < currentIndex
            ? 100
            : index === currentIndex
              ? progressPercent
              : 0;
        return (
          <div
            key={index}
            className="h-[3px] flex-1 overflow-hidden rounded-full bg-[#FEFFED]/30"
          >
            <div
              className="h-full rounded-full transition-[width] duration-75 ease-linear"
              style={{
                width: `${fill}%`,
                backgroundColor: "#FEFFED",
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
