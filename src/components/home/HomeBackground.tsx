import Image from "next/image";

export function HomeBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 mx-auto w-full"
    >
      <Image
        src="/images/home/landing-page-bg.png"
        alt=""
        fill
        priority
        sizes="(min-width: 402px) 402px, 100vw"
        className="object-cover object-top"
      />
    </div>
  );
}
