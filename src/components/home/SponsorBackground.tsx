import Image from "next/image";

/** Figma "Sponsors Section" (868:1033, 868:1055): clouds, then plain blue. */
export function SponsorBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 flex flex-col overflow-hidden"
    >
      {/* Only the bottom part of this image has clouds. It is a little wider
          than the screen, which hides its uneven side edges, and its end fades
          into the blue below. */}
      <div className="relative z-10 -ml-[1.25%] aspect-[409/135] w-[102%] shrink-0 mask-b-from-85%">
        <Image
          src="/images/games/game-layer-ig-24.webp"
          alt=""
          fill
          sizes="(min-width: 480px) 490px, 102vw"
          className="object-cover object-bottom"
        />
      </div>
      <div className="-mt-5 flex-1 bg-[#b0cdfb]" />
    </div>
  );
}
