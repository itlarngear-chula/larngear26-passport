import { Sriracha } from "next/font/google";

/**
 * Handwriting of the letter on Home, the same as on the keepsake card. On its
 * own, so Home does not load every Wrap font, and not preloaded, because the
 * letter shows only once.
 */
export const letterFont = Sriracha({
  subsets: ["latin", "thai"],
  weight: "400",
  display: "swap",
  preload: false,
});
