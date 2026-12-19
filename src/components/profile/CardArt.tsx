import Image from "next/image";

type CardArtProps = {
  /** Figma UI page: "wave" is 1070:2086, "corners" is 1070:2125. */
  variant: "wave" | "corners";
};

/**
 * Background art of the profile cards. The card around it needs
 * `relative isolate overflow-hidden`.
 */
export function CardArt({ variant }: CardArtProps) {
  if (variant === "wave")
    return (
      <Image
        src="/images/profile/card-wave.webp"
        alt=""
        fill
        sizes="552px"
        className="-z-1 object-cover"
      />
    );

  return (
    <>
      <Image
        src="/images/profile/card-corner-top.webp"
        alt=""
        fill
        sizes="552px"
        className="-z-1 object-cover"
      />
      <div className="absolute top-[-15.64%] left-[-22.53%] -z-1 h-[147.84%] w-full">
        <Image
          src="/images/profile/card-corner-bottom.webp"
          alt=""
          fill
          sizes="552px"
        />
      </div>
    </>
  );
}
