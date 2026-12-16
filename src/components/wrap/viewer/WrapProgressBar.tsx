"use client";

interface WrapProgressBarProps {
  total: number;
  currentIndex: number;
  /** 0..100 progress for the active slide. */
  progressPercent: number;
  accentColor: string;
}

export function WrapProgressBar({
  total,
  currentIndex,
  progressPercent,
  accentColor,
}: WrapProgressBarProps) {
  if (total <= 0) return null;

  return (
    <div
      className="pointer-events-none absolute inset-x-4 top-4 z-30 flex gap-1.5"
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
            className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
          >
            <div
              className="h-full rounded-full transition-[width] duration-75 ease-linear"
              style={{
                width: `${fill}%`,
                backgroundColor: accentColor,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
