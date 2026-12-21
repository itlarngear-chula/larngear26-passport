import Image from "next/image";

/**
 * Background of the Figma board (UI page, 707:2107): the blue gradient, the
 * clouds with the moon, and the cloud bank behind the bottom menu. Place it in
 * a `relative isolate` container. The gradient and the cloud bank are the same
 * Figma images as on the Games page.
 */
export function BoardBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      <Image
        src="/images/games/game-background.webp"
        alt=""
        fill
        loading="eager"
        sizes="100vw"
        className="object-cover"
      />
      {/* Phones: full width. Wider screens have no Figma frame, so the art
          stays in a middle column and its sides fade out. */}
      <div className="absolute inset-0 md:inset-x-auto md:left-1/2 md:w-[480px] md:-translate-x-1/2 md:mask-x-from-85%">
        {/* The moon sits next to the star of the tree, as in Figma. */}
        <Image
          src="/images/board/clouds-and-moon.webp"
          alt=""
          width={402}
          height={520}
          loading="eager"
          sizes="(min-width: 768px) 480px, 100vw"
          className="absolute top-[172px] left-0 h-auto w-full"
        />
        {/* Only the bottom part of this image has clouds. As in Figma, it is a
            little wider than the screen, which hides its uneven side edges. */}
        <div className="absolute bottom-0 left-[-1.25%] aspect-[409/156] w-[102%]">
          <Image
            src="/images/games/game-layer-ig-24.webp"
            alt=""
            fill
            loading="eager"
            sizes="(min-width: 768px) 480px, 100vw"
            className="object-cover object-bottom"
          />
        </div>
      </div>
    </div>
  );
}
