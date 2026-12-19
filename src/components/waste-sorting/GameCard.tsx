import Image from "next/image";
import type { HTMLAttributes, Ref } from "react";
import { cn } from "@/lib/cn";

/** The pictures of the frame and the size each one has in Figma. */
const PICTURE_SIZES = {
  card: "h-437 w-380",
  "card-tall": "h-600 w-398",
  "card-result": "h-446 w-402",
};

export type GameCardProps = {
  picture?: keyof typeof PICTURE_SIZES;
  ref?: Ref<HTMLDivElement>;
} & HTMLAttributes<HTMLDivElement>;

/** The decorated frame around the start screen, instructions and result. */
export function GameCard({
  picture = "card",
  className,
  children,
  ...props
}: GameCardProps) {
  return (
    <div
      className={cn(
        "relative isolate flex flex-col items-center text-[#80329f]",
        PICTURE_SIZES[picture],
        className,
      )}
      {...props}
    >
      <Image
        src={`/images/waste-sorting/${picture}.webp`}
        alt=""
        fill
        priority
        // Already small, and WasteSortingGame loads the other two early.
        unoptimized
        className="-z-10"
      />
      {children}
    </div>
  );
}
