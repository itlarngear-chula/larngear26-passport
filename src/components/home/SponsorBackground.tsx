import Image from "next/image";

export function SponsorBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      <Image
        src="/images/sponsor/sponsor-bg.webp"
        alt=""
        width={402}
        height={789}
        className="absolute bottom-0 left-1/2 h-auto w-full -translate-x-1/2"
      />
    </div>
  );
}
