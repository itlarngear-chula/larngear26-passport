import { Megaphone } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/cn";
import type { Decoration } from "@/types/message";
import { decorationName } from "../DecorationPicker";
import { DECORATION_ART } from "../tree-layout";

export type AdminMessageIconProps = {
  /** null for an announcement, which shows a megaphone. */
  decoration: Decoration | null;
  className?: string;
};

/**
 * Small square picture of a list row: the decoration on navy, as on the tree,
 * or a megaphone for an announcement.
 */
export function AdminMessageIcon({
  decoration,
  className,
}: AdminMessageIconProps) {
  if (decoration === null)
    return (
      <span
        className={cn(
          "bg-plain-lavender text-neon-navy flex size-14 shrink-0 items-center justify-center rounded-xl",
          className,
        )}
      >
        <Megaphone aria-label="ประกาศ" className="size-7" />
      </span>
    );

  return (
    <span
      className={cn(
        "bg-background-700 relative block size-14 shrink-0 overflow-hidden rounded-xl",
        className,
      )}
    >
      <Image
        src={DECORATION_ART[decoration].src}
        alt={decorationName(decoration)}
        fill
        sizes="56px"
        className="scale-125 object-contain"
      />
    </span>
  );
}
