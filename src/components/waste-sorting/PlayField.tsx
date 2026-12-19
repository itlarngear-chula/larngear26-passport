"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import {
  OUTCOME_SCORES,
  WASTE_BINS,
  type SortOutcome,
} from "@/config/waste-sorting";
import { cn } from "@/lib/cn";
import {
  advance,
  cancelHeld,
  createField,
  createSchedule,
  dropHeld,
  moveHeld,
  pickUp,
  type FallingItem,
  type Field,
  type Point,
} from "./falling-items";

const POINTS_SHOWN_MS = 800;

/**
 * The most the items move in one frame. If the phone freezes for a moment or
 * the camper switches apps, they go on from where they were instead of jumping
 * into the bins. The round timer does not wait.
 */
const MAX_STEP_MS = 100;

export type PlayFieldProps = {
  /** When the round ends, on the performance.now() clock. */
  endsAt: number;
  onScore: (itemId: number, outcome: SortOutcome) => void;
};

/**
 * The falling items and the drag (Figma "play", 658:4664). Render it only
 * while a round is running: every new one starts with its own items.
 * The rules are in falling-items.ts; this adds the clock and the touches.
 */
export function PlayField({ endsAt, onScore }: PlayFieldProps) {
  const [field, setField] = useState(() => createField(createSchedule()));
  // The clock and the touches both change the field, also between two renders.
  const latestField = useRef(field);
  const areaRef = useRef<HTMLDivElement>(null);
  // The finger that holds the item. Others are ignored until it lets go.
  const heldPointerId = useRef<number | null>(null);
  // From the finger to the middle of the item, so it does not jump.
  const grabOffset = useRef<Point>({ x: 0, y: 0 });

  const update = useCallback(
    (next: Field) => {
      // Nothing moves or counts between the last moment and the result.
      if (performance.now() >= endsAt) return;
      const newResults = next.results.slice(latestField.current.results.length);
      latestField.current = next;
      setField(next);
      for (const { itemId, outcome } of newResults) onScore(itemId, outcome);
    },
    [endsAt, onScore],
  );

  useEffect(() => {
    let previous = performance.now();
    function loop() {
      const now = performance.now();
      const step = Math.min(now - previous, MAX_STEP_MS);
      previous = now;
      update(advance(latestField.current, latestField.current.time + step));
      frame = requestAnimationFrame(loop);
    }
    let frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [update]);

  function toFieldPoint(event: PointerEvent): Point {
    const area = areaRef.current!.getBoundingClientRect();
    return {
      x: (event.clientX - area.left) / area.width,
      y: (event.clientY - area.top) / area.height,
    };
  }

  function handlePointerDown(event: PointerEvent, item: FallingItem) {
    // Only the main mouse button: a right click may never send its "up".
    if (event.button !== 0) return;
    const next = pickUp(latestField.current, item.id);
    if (next === latestField.current) return;
    // Keeps sending this finger's moves here, also when it is too fast.
    event.currentTarget.setPointerCapture(event.pointerId);
    heldPointerId.current = event.pointerId;
    const finger = toFieldPoint(event);
    grabOffset.current = { x: item.x - finger.x, y: item.y - finger.y };
    update(next);
  }

  function handlePointerMove(event: PointerEvent) {
    if (event.pointerId !== heldPointerId.current) return;
    const finger = toFieldPoint(event);
    update(
      moveHeld(latestField.current, {
        x: finger.x + grabOffset.current.x,
        y: finger.y + grabOffset.current.y,
      }),
    );
  }

  function letGo(event: PointerEvent, finish: (field: Field) => Field) {
    if (event.pointerId !== heldPointerId.current) return;
    heldPointerId.current = null;
    update(finish(latestField.current));
  }

  return (
    <div className="absolute inset-x-0 top-200 bottom-0 touch-none">
      {/* From where the items appear down to the opening of the bins. */}
      <div
        ref={areaRef}
        className="[container-type:size] absolute inset-x-0 top-0 bottom-216"
      >
        {field.falling.map((item) => {
          const isHeld = item.id === field.heldId;
          return (
            <div
              key={item.id}
              className={cn(
                "absolute top-0 left-0 size-76 cursor-grab will-change-transform [-webkit-touch-callout:none]",
                isHeld && "z-10 cursor-grabbing",
              )}
              style={{
                transform: `translate(calc(${item.x * 100}cqw - 50%), calc(${item.y * 100}cqh - 50%))`,
                // Fades in, instead of popping up out of nowhere.
                opacity: isHeld ? 1 : Math.min(1, item.y * 10),
              }}
              onPointerDown={(event) => handlePointerDown(event, item)}
              onPointerMove={handlePointerMove}
              onPointerUp={(event) => letGo(event, dropHeld)}
              // Comes last, however the touch ended. After an "up" there is
              // nothing left to cancel.
              onLostPointerCapture={(event) => letGo(event, cancelHeld)}
            >
              <Image
                src={`/images/waste-sorting/${item.item.id}.webp`}
                alt={item.item.label}
                fill
                unoptimized
                draggable={false}
                className="pointer-events-none object-contain"
              />
            </div>
          );
        })}

        {field.results
          .filter(({ at }) => field.time - at < POINTS_SHOWN_MS)
          .map(({ itemId, outcome, binIndex }) => {
            const points = OUTCOME_SCORES[outcome];
            return (
              <p
                key={itemId}
                className={cn(
                  "pointer-events-none absolute bottom-22 -translate-x-1/2 text-[length:--spacing(27)] leading-[1.5] [text-shadow:1px_1px_white,-1px_1px_white,1px_-1px_white,-1px_-1px_white]",
                  points > 0 ? "text-[#30d321]" : "text-[#d0451b]",
                )}
                style={{
                  left: `${((binIndex + 0.5) / WASTE_BINS.length) * 100}%`,
                }}
              >
                {points > 0 ? `+${points}` : points}
              </p>
            );
          })}
      </div>
    </div>
  );
}
