import Image from "next/image";
import type { HTMLAttributes, Ref } from "react";
import { cn } from "@/lib/cn";

export type GameCardProps = {
  isTall?: boolean;
  ref?: Ref<HTMLDivElement>;
} & HTMLAttributes<HTMLDivElement>;

/** The decorated frame around the start screen, instructions and result. */
export function GameCard({
  isTall = false,
  className,
  children,
  ...props
}: GameCardProps) {
  return (
    <div
      className={cn(
        "relative isolate flex flex-col items-center text-[#80329f]",
        isTall ? "h-600 w-398" : "h-437 w-380",
        className,
      )}
      {...props}
    >
      <Image
        src={`/images/waste-sorting/${isTall ? "card-tall" : "card"}.webp`}
        alt=""
        fill
        priority
        // Already small, and the tall one is loaded early by WasteSortingGame.
        unoptimized
        className="-z-10"
      />
      {children}
    </div>
  );
}
