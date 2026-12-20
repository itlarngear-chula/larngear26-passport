/**
 * Rim colour for each department medal, taken from the main ink colour of
 * its art and brightened where needed so the rim still shows on the navy
 * cards. Keyed by the art file name under /images/badges/booths/.
 */
export const MEDAL_COLORS: Record<string, string> = {
  nano: "#5aa05a",
  "cp-cedt": "#a07a44",
  ce: "#c9a35a",
  ice: "#3a9bc4",
  ie: "#a84848",
  semi: "#7d8a96",
  sv: "#4a6fb0",
  ge: "#9a9a44",
  pe: "#7a7a7a",
  "me-ae": "#1a9cc0",
  metal: "#7a9a9a",
  adme: "#d97836",
  aero: "#c05050",
  ne: "#8a62a8",
  "che-chpe": "#34a07e",
  envi: "#5f8a3a",
  robot: "#7a8792",
  ee: "#c4a41a",
};

/** Lavender, used for art that has no department colour. */
export const DEFAULT_MEDAL_COLOR = "#dbbcf5";

const BOOTH_ART = /\/images\/badges\/booths\/([a-z0-9-]+)\.webp$/;

export function medalColor(badgeImage: string | null): string {
  const slug = badgeImage?.match(BOOTH_ART)?.[1];
  return (slug && MEDAL_COLORS[slug]) || DEFAULT_MEDAL_COLOR;
}
