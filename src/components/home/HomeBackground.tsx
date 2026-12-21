import Image from "next/image";

const FULL_WIDTH = "(min-width: 480px) 480px, 100vw";

/** Fades the sides of the art on wide screens, where the sky goes on. */
const FADE_SIDES = "md:mask-x-from-85%";

/**
 * Wide screens (768px and up) only: the sky across the whole screen, as on
 * the Games and board pages. Phones keep the Figma sky in HomeBackground.
 */
export function HomeWideSky() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 hidden md:block"
    >
      <Image
        src="/images/games/game-background.webp"
        alt=""
        fill
        loading="eager"
        sizes="100vw"
        className="object-cover"
      />
    </div>
  );
}

/**
 * Background of the Figma "Home" screen (868:1031): the sky fills the page
 * whatever its height, and the art around the logo stays at the top. On wide
 * screens the sky comes from HomeWideSky instead.
 */
export function HomeBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Figma stretches the sky to the page and shows its right side. */}
      <div className="absolute inset-y-0 left-[-73.85%] w-[173.93%] md:hidden">
        <Image
          src="/images/games/game-background.webp"
          alt=""
          fill
          loading="eager"
          sizes="(min-width: 480px) 835px, 174vw"
        />
      </div>
      <Image
        src="/images/home/hero-art.webp"
        alt=""
        width={402}
        height={628}
        loading="eager"
        sizes={FULL_WIDTH}
        className={`absolute top-0 left-0 h-auto w-full ${FADE_SIDES}`}
      />
    </div>
  );
}

/**
 * The art behind the FAQs: the ribbon under the title, and the planet that
 * rises from the sponsor clouds. It moves with the section, because the
 * height above it changes. Place it in a `relative` box around the FAQs.
 */
export function FaqBackground() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      {/* The lowest 27% is behind the clouds. */}
      <div
        className={`absolute top-full left-0 aspect-[402/494] w-full -translate-y-[73%] ${FADE_SIDES}`}
      >
        <Image src="/images/home/planet.webp" alt="" fill sizes={FULL_WIDTH} />
      </div>
      {/* Tints the planet. Runs on behind the clouds, so its end does not show.
          Wide screens: as wide as the screen, with a soft top edge. */}
      <div className="absolute inset-x-0 -top-2.5 -bottom-40 bg-linear-to-b from-[#c2b0c266] to-[#08173866] md:right-[calc(50%-50vw)] md:left-[calc(50%-50vw)] md:mask-t-from-[calc(100%-120px)]" />
      {/* 63.7% down the ribbon is where Figma puts the middle of the title. */}
      <Image
        src="/images/home/faq-ribbon.webp"
        alt=""
        width={402}
        height={562}
        sizes={FULL_WIDTH}
        className={`absolute top-6 left-0 h-auto w-full -translate-y-[63.7%] ${FADE_SIDES}`}
      />
    </div>
  );
}
