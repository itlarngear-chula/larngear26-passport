import Image from "next/image";

/**
 * Background of the Figma Landing Page FAQs section (node 347:713): the sky
 * and planet artwork, with a blurred lavender ribbon behind the title.
 * Place it as the first child of a `relative isolate overflow-hidden` parent.
 */
export function FaqBackdrop() {
  return (
    <div
      aria-hidden
      className="bg-background-500 pointer-events-none absolute inset-0 -z-10"
    >
      {/* Fixed, so opening an FAQ or a long list never shifts or stretches
          it. lvh: no resize when the mobile address bar hides. */}
      <div className="fixed inset-x-0 top-0 h-lvh">
        <Image
          src="/images/faq/faq-bg.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-[50%_60%]"
        />
        {/* Cream text must stay readable over the bright planet. */}
        <div className="bg-background-500/65 absolute inset-0" />
      </div>

      <svg
        viewBox="0 0 402 280"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-72 w-full overflow-visible blur-md"
      >
        <defs>
          <linearGradient id="faq-ribbon">
            <stop offset="0" stopColor="var(--color-plain-lavender)" />
            <stop offset="0.7" stopColor="var(--color-plain-lavender)" />
            <stop offset="1" stopColor="var(--color-plain-peach)" />
          </linearGradient>
        </defs>
        <path
          d="M-40 50C60 0 120 15 200 50C280 80 340 30 450-110V40C380 135 260 135 180 155C90 175 40 205-40 275Z"
          fill="url(#faq-ribbon)"
          fillOpacity="0.6"
        />
      </svg>
    </div>
  );
}
