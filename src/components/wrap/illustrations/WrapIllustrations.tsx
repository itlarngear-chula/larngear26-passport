/* eslint-disable @next/next/no-img-element */
"use client";

/**
 * Shared 8-house constellation graphic exported for Wrap state screens
 * (used by WrapStateScreen in IT-04-FE-04).
 */
export function ConstellationSvg({
  className = "w-full",
}: {
  accentColor?: string;
  className?: string;
}) {
  return (
    <div className={`relative aspect-[365/160] ${className}`} aria-hidden>
      <img
        src="/images/wrap/constellation-lines.svg"
        alt=""
        className="pointer-events-none absolute inset-[15.2%_5.94%_23.2%_5.94%] h-[61.6%] w-[88.12%] max-w-none"
      />
      <img
        src="/images/wrap/constellation-stars.svg"
        alt=""
        className="pointer-events-none absolute inset-[2.4%_0.94%_12.8%_1.87%] h-[84.8%] w-[97.19%] max-w-none"
      />
    </div>
  );
}
