import Image from "next/image";
import type { MouseEventHandler } from "react";
import { cn } from "@/lib/cn";
import type { TreeMessage } from "@/types/message";
import {
  DECORATION_ART,
  TREE_HEIGHT,
  TREE_WIDTH,
  percent,
  type DecorationArt,
  type Point,
} from "./tree-layout";

export type MessageDecorationProps = {
  message: TreeMessage;
  /** Centre of the decoration on the tree, from TREE_SLOTS. */
  center: Point;
  /** True while the message popup of this decoration is showing. */
  isOpen: boolean;
  onClick: MouseEventHandler<HTMLButtonElement>;
};

// One decoration with its name, e.g. Figma "sock" + "nongae" (707:2107).
// The button is smaller than the image, see DecorationArt.tapArea.
export function MessageDecoration({
  message,
  center,
  isOpen,
  onClick,
}: MessageDecorationProps) {
  const { src, size, tapArea, name } = DECORATION_ART[message.decoration];

  return (
    // No transform here: it would trap the name's z-index inside this div, and
    // the next decoration could cover the name.
    <div
      className="pointer-events-none absolute aspect-square"
      style={{
        left: percent(center.x - size / 2, TREE_WIDTH),
        top: percent(center.y - size / 2, TREE_HEIGHT),
        width: percent(size, TREE_WIDTH),
      }}
    >
      <Image
        src={src}
        alt=""
        width={size}
        height={size}
        className={cn(
          "size-full",
          message.isOwn &&
            "drop-shadow-[3px_4px_10px_var(--color-plain-cream)]",
        )}
      />
      {message.isOwn && <OwnTag art={DECORATION_ART[message.decoration]} />}
      <span
        aria-hidden
        className="text-caption text-plain-cream absolute z-1 -translate-x-1/2 font-semibold whitespace-nowrap text-shadow-[1px_1px_10px_var(--color-plain-cream)]"
        style={{ left: percent(name.x, size), top: percent(name.y, size) }}
      >
        {message.name}
      </span>
      <button
        type="button"
        aria-label={message.isOwn ? `${message.name} (ME)` : message.name}
        aria-expanded={isOpen}
        onClick={onClick}
        className="focus-visible:outline-neon-cyan pointer-events-auto absolute cursor-pointer rounded-lg focus-visible:outline-2"
        style={{
          left: percent(tapArea.left, size),
          top: percent(tapArea.top, size),
          width: percent(tapArea.width, size),
          height: percent(tapArea.height, size),
        }}
      />
    </div>
  );
}

/**
 * The "ME" star on the camper's own decoration. It hangs on the corner of the
 * visible part. Figma only shows it on the sock, and this matches that.
 */
function OwnTag({ art: { size, tapArea } }: { art: DecorationArt }) {
  return (
    <span
      aria-hidden
      className="absolute"
      style={{
        left: percent(tapArea.left - 35, size),
        top: percent(tapArea.top - 12, size),
        width: percent(93, size),
        height: percent(58, size),
      }}
    >
      <Image src="/images/board/me-star.png" alt="" fill sizes="93px" />
      <span className="text-caption text-plain-sky absolute top-[21%] left-[39%] -translate-x-1/2 font-bold">
        ME
      </span>
    </span>
  );
}
