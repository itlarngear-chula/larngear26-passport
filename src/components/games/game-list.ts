import type { GameId } from "@/mocks/games/game-status";

export interface GameListItem {
  id: GameId;
  /** A line break is shown as in Figma. */
  title: string;
  href: string;
  artwork: "waste" | "wordle";
  /** Set true when the matching game page has been deployed. */
  ready: boolean;
}

/** Keep the home card inventory in one place as games are added or shipped. */
export const GAME_LIST: ReadonlyArray<GameListItem> = [
  {
    id: "wasteSorting",
    title: "เพราะความจริงน่ะ\nมีเพียงถังเดียวเท่านั้น!",
    href: "/games/waste-sorting",
    artwork: "waste",
    ready: true,
  },
  {
    id: "wordle",
    title: "From A-B-C to Z\nช่วยมาสอนทีว่าคำนี้คือคำอะไร?",
    href: "/games/wordle",
    artwork: "wordle",
    ready: true,
  },
];
