import Image from "next/image";

/**
 * Figma "Sponsors Section" (868:1033, 868:1055): clouds, then plain blue. On
 * wide screens both run across the whole screen.
 */
export function SponsorBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 flex flex-col overflow-hidden md:right-[calc(50%-50vw)] md:left-[calc(50%-50vw)]"
    >
      {/* Only the bottom part of this image has clouds. It is a little wider
          than the screen, which hides its uneven side edges, and its end fades
          into the blue below. */}
      <div className="relative z-10 -ml-[1.25%] aspect-[409/135] w-[102%] shrink-0 mask-b-from-85% md:hidden">
        <Image
          src="/images/games/game-layer-ig-24.webp"
          alt=""
          fill
          sizes="(min-width: 480px) 490px, 102vw"
          className="object-cover object-bottom"
        />
      </div>
      {/* Wide screens: the same clouds, repeated. Every second copy is
          mirrored in the image, so they join without a seam. */}
      <div className="relative z-10 hidden h-[162px] shrink-0 bg-[url(/images/home/sponsor-clouds-tile.webp)] bg-size-[auto_100%] bg-bottom bg-repeat-x md:block" />
      <div className="-mt-5 flex-1 bg-[#b0cdfb]" />
    </div>
  );
}
