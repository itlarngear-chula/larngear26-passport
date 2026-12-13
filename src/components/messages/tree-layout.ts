import {
  TREE_MAX_MESSAGES,
  type Decoration,
  type TreeMessage,
} from "@/types/message";

/**
 * Where everything sits on the Christmas tree. All numbers are px measured in
 * Figma (UI page, 707:2107), from the top left corner of the tree area.
 * Components turn them into percentages, so the tree scales as one piece.
 */

export type Point = { x: number; y: number };
type Box = { left: number; top: number; width: number; height: number };

export const TREE_WIDTH = 402;
export const TREE_HEIGHT = 474;

/** tree.png is larger than the tree area because of the glow around it. */
export const TREE_IMAGE: Box = { left: -72, top: -79, width: 562, height: 637 };

/** Centre of each decoration. The first slot belongs to the camper's own. */
export const TREE_SLOTS: ReadonlyArray<Point> = [
  { x: 164.5, y: 103.5 },
  { x: 237.5, y: 129.5 },
  { x: 138.5, y: 190.5 },
  { x: 227.5, y: 211.5 },
  { x: 306, y: 234 },
  { x: 102, y: 269 },
  { x: 173.5, y: 284.5 },
  { x: 255.5, y: 317.5 },
  { x: 346.5, y: 355.5 },
  { x: 49.5, y: 364.5 },
  { x: 133, y: 377 },
  { x: 220, y: 383 },
];

export type DecorationArt = {
  src: string;
  /** Width and height of the square image. */
  size: number;
  /**
   * The visible part of the image. Only this part can be tapped: the images
   * have clear edges that would cover the decorations next to them.
   */
  tapArea: Box;
  /** Top centre of the name under the decoration. */
  name: Point;
};

export const DECORATION_ART: Record<Decoration, DecorationArt> = {
  sock: {
    src: "/images/board/sock.png",
    size: 85,
    tapArea: { left: 15, top: 9, width: 59, height: 65 },
    name: { x: 49, y: 74 },
  },
  candy: {
    src: "/images/board/candy.png",
    size: 85,
    tapArea: { left: 26, top: 6, width: 36, height: 72 },
    name: { x: 40, y: 78 },
  },
  letter: {
    src: "/images/board/letter.png",
    size: 85,
    tapArea: { left: 4, top: 14, width: 77, height: 59 },
    name: { x: 44, y: 72 },
  },
  bell: {
    src: "/images/board/bell.png",
    size: 115,
    tapArea: { left: 19, top: 28, width: 79, height: 60 },
    name: { x: 59, y: 88 },
  },
  snowman: {
    src: "/images/board/snowman.png",
    size: 80,
    tapArea: { left: 10, top: 0, width: 61, height: 78 },
    name: { x: 42, y: 77 },
  },
  cookie: {
    src: "/images/board/cookie.png",
    size: 98,
    tapArea: { left: 19, top: 15, width: 61, height: 75 },
    name: { x: 54, y: 89 },
  },
};

export type PlacedMessage = { message: TreeMessage; slot: number };

/**
 * Give each message a slot on the tree.
 *
 * Slot 0 is kept for the camper's own message. Until they post, the last
 * message of a full tree borrows it. Posting replaces exactly that message
 * (see withOwnMessage), so the other decorations stay where they are.
 */
export function placeMessages(
  messages: Array<TreeMessage>,
): Array<PlacedMessage> {
  // The API contract is not final: skip decorations this version cannot draw.
  const drawable = messages.filter((message) =>
    Object.hasOwn(DECORATION_ART, message.decoration),
  );
  const own = drawable.find((message) => message.isOwn);
  const others = drawable.filter((message) => !message.isOwn);

  const otherSlots = TREE_MAX_MESSAGES - 1;
  const first = own ?? others[otherSlots];
  const placed = others
    .slice(0, otherSlots)
    .map((message, index) => ({ message, slot: index + 1 }));

  return first ? [{ message: first, slot: 0 }, ...placed] : placed;
}

/** CSS percentage, e.g. for `left` inside the tree area. */
export function percent(part: number, whole: number) {
  return `${(part / whole) * 100}%`;
}
