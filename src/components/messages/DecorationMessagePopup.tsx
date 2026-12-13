import { cn } from "@/lib/cn";
import { TREE_HEIGHT, TREE_WIDTH, percent, type Point } from "./tree-layout";

export type DecorationMessagePopupProps = {
  content: string;
  /** Centre of the decoration this message belongs to, from TREE_SLOTS. */
  center: Point;
};

// Figma message bubble (707:2523). The tail points at the decoration. The box
// opens towards the middle of the tree and slides sideways to stay on screen.
export function DecorationMessagePopup({
  content,
  center,
}: DecorationMessagePopupProps) {
  const opensLeft = center.x > TREE_WIDTH / 2;
  const tip = {
    x: center.x + (opensLeft ? -15.5 : 15.5),
    y: center.y - 24.5,
  };
  // From the edge of the tree to the box, which starts 8px past the tail tip.
  const spaceBeforeBox = (opensLeft ? TREE_WIDTH - tip.x : tip.x) + 8;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 drop-shadow-[0_1px_5px_rgba(0,0,0,0.25)]">
      <svg
        aria-hidden
        viewBox="0 0 28 12"
        className={cn(
          "fill-base-white absolute h-3 w-7 -translate-y-full",
          opensLeft && "-translate-x-full -scale-x-100",
        )}
        style={{
          left: percent(tip.x, TREE_WIDTH),
          top: percent(tip.y, TREE_HEIGHT),
        }}
      >
        <path d="M28 9.5 0 12 12 1.7 28 0Z" />
      </svg>
      {/* Ends just above the tail tip. A box too tall for that grows down. */}
      <div
        className={cn(
          "absolute inset-x-0 top-0 flex items-end",
          opensLeft && "flex-row-reverse",
        )}
        style={{ minHeight: percent(tip.y - 2.4, TREE_HEIGHT) }}
      >
        {/* Shrinks when the box needs the room, so the box never overflows. */}
        <span
          className="min-w-2 shrink"
          style={{ width: percent(spaceBeforeBox, TREE_WIDTH) }}
        />
        <p
          className={cn(
            "text-th-h4 bg-base-white text-base-black pointer-events-auto max-h-60 w-max max-w-[240px] shrink-0 overflow-y-auto rounded-[20px] p-3 wrap-anywhere whitespace-pre-wrap",
            opensLeft ? "ml-2" : "mr-2",
          )}
        >
          {content}
        </p>
      </div>
    </div>
  );
}
