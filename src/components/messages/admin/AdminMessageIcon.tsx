import { Megaphone, MessageCircle } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/cn";
import type { AdminMessage } from "@/types/message";
import { decorationName } from "../DecorationPicker";
import { DECORATION_ART } from "../tree-layout";
import { kindLabel } from "./admin-message-format";

export type AdminMessageIconProps = {
  message: Pick<AdminMessage, "kind" | "decoration">;
  className?: string;
};

/**
 * Small square picture of a list row: the decoration on navy, as on the tree,
 * a megaphone for an announcement, or a speech bubble for an old house message.
 */
export function AdminMessageIcon({
  message,
  className,
}: AdminMessageIconProps) {
  const { kind, decoration } = message;
  if (decoration === null)
    return (
      <span
        className={cn(
          "bg-plain-lavender text-neon-navy flex size-14 shrink-0 items-center justify-center rounded-xl",
          className,
        )}
      >
        {kind === "announcement" ? (
          <Megaphone aria-label={kindLabel(message)} className="size-7" />
        ) : (
          <MessageCircle aria-label={kindLabel(message)} className="size-7" />
        )}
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
