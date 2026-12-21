import Image from "next/image";
import { SponsorBackground } from "@/components/home/SponsorBackground";

const FIRST_ROW_SPONSORS = [
  {
    src: "/images/sponsor/lactasoy.webp",
    alt: "Lactasoy",
    width: 170,
    height: 89,
  },
  {
    src: "/images/sponsor/sprinkle.webp",
    alt: "Sprinkle",
    width: 170,
    height: 41,
  },
] as const;

const SECOND_ROW_SPONSORS = [
  {
    src: "/images/sponsor/snackjack.webp",
    alt: "Snack Jack",
    width: 168,
    height: 168,
  },
  {
    src: "/images/sponsor/parabola.webp",
    alt: "Parabola",
    width: 168,
    height: 168,
    className: "bg-white",
  },
] as const;

const THIRD_ROW_SPONSOR = {
  src: "/images/sponsor/kohkae.webp",
  alt: "Kohkae",
  width: 168,
  height: 220,
};

const FOURTH_ROW_SPONSOR = {
  src: "/images/sponsor/kohkae.webp",
  alt: "Kohkae",
  width: 250,
  height: 58,
};

type Sponsor = {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
};

function SponsorLogo({ src, alt, width, height, className }: Sponsor) {
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={className}
    />
  );
}

export function HomeSponsorsSection() {
  return (
    <section
      aria-labelledby="home-sponsors-title"
      className="relative isolate w-full overflow-hidden px-6 pt-[82px] pb-[104px] md:overflow-visible"
    >
      <SponsorBackground />
      <div className="relative z-10 w-full">
        <h2
          id="home-sponsors-title"
          className="text-th-display text-plain-cream pb-10 text-center text-[2rem] tracking-[0.01em]"
        >
          สนับสนุนโดย
        </h2>
        <div className="flex w-full flex-col items-center justify-center gap-6">
          <div className="flex items-center justify-center gap-4">
            {FIRST_ROW_SPONSORS.map((sponsor) => (
              <SponsorLogo key={sponsor.alt} {...sponsor} />
            ))}
          </div>
          <div className="flex justify-center gap-4.5">
            {SECOND_ROW_SPONSORS.map((sponsor) => (
              <SponsorLogo key={sponsor.alt} {...sponsor} />
            ))}
          </div>
          <SponsorLogo {...THIRD_ROW_SPONSOR} />
        </div>
      </div>
    </section>
  );
}
