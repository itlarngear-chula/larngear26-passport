/**
 * Draws the three keepsake cards on a canvas: "stars" (15B), "scrapbook"
 * (15C) and "cards". The picture a camper saves or shares is exactly the
 * preview. Plain 2D canvas only: it works the same in Safari on iPhone and in
 * Chrome on Android, and needs no extra library. Browser only.
 */
import type { WrapShareCardDesign, WrapShareCardSlide } from "@/types/wrap";
import { alignedLeft, resetTextWidths, textWidth } from "./text-width";

export const SHARE_CARD_WIDTH = 402;
export const SHARE_CARD_HEIGHT = 874;
/**
 * The saved PNG is an Instagram story: 1080x1920 (9:16). The design is drawn
 * full height in the middle, and its background runs on into the side bands
 * (see SHARE_CARD_BLEED), so the picture fills the story with no bars.
 */
export const SHARE_CARD_EXPORT_WIDTH = 1080;
export const SHARE_CARD_EXPORT_HEIGHT = 1920;
const SHARE_CARD_SCALE = SHARE_CARD_EXPORT_HEIGHT / SHARE_CARD_HEIGHT;
/** Design units the background reaches past each side of the design. */
export const SHARE_CARD_BLEED = Math.ceil(
  (SHARE_CARD_EXPORT_WIDTH / SHARE_CARD_SCALE - SHARE_CARD_WIDTH) / 2,
);

/**
 * How many memory photos each design shows. With fewer uploads, the photos
 * repeat (see photoAt) so no picture spot is left empty.
 */
export const SHARE_CARD_PHOTO_SLOTS: Record<WrapShareCardDesign, number> = {
  stars: 6,
  scrapbook: 1,
  cards: 4,
};

/** Photo for picture spot `index`, cycling through the photos that loaded. */
function photoAt(
  images: { photos: Array<HTMLImageElement | null> },
  index: number,
): HTMLImageElement | null {
  const loaded = images.photos.filter(
    (photo): photo is HTMLImageElement => photo !== null,
  );
  return loaded.length ? loaded[index % loaded.length] : null;
}

/** A photo cropped to fill a circle (the circle path is already clipped). */
function circlePhoto(
  ctx: CanvasRenderingContext2D,
  photo: HTMLImageElement,
  cx: number,
  cy: number,
  r: number,
) {
  coverImage(ctx, photo, cx - r, cy - r, r * 2, r * 2);
}

export interface ShareCardFonts {
  kanit: string;
  bodoni: string;
  alexBrush: string;
  sriracha: string;
}

type Mascot = "crab" | "starCreatures" | "sheep" | "cat" | "dolphins";

const MASCOT_URLS: Record<Mascot, string> = {
  crab: "/images/wrap/v2/crab.png",
  starCreatures: "/images/wrap/v2/star-creatures.png",
  sheep: "/images/wrap/v2/sheep.png",
  cat: "/images/wrap/v2/cat.png",
  dolphins: "/images/wrap/v2/dolphins.png",
};

const DESIGN_MASCOTS: Record<WrapShareCardDesign, Array<Mascot>> = {
  stars: ["sheep", "starCreatures", "crab", "dolphins"],
  scrapbook: ["crab", "starCreatures", "cat"],
  cards: ["starCreatures", "sheep", "cat", "dolphins"],
};

interface ShareCardImages {
  house: HTMLImageElement | null;
  photos: Array<HTMLImageElement | null>;
  mascots: Partial<Record<Mascot, HTMLImageElement | null>>;
  constellations: Array<HTMLImageElement | null>;
}

type Ctx = CanvasRenderingContext2D;

const INK = "#1E2358";
const NAVY = "#2A2B78";
const CREAM = "#FEFFED";
const PINK = "#FCACC9";
const LAVENDER = "#D7B7F6";
const TALL_HOUSE_PICTURES = new Set(["house-2", "house-4", "house-7"]);

/**
 * The real family names behind the Wrap font variables (next/font gives them
 * generated names), read from an element inside the Wrap canvas.
 */
export function resolveShareCardFonts(el: Element): ShareCardFonts {
  const style = getComputedStyle(el);
  const read = (name: string, fallback: string) =>
    style.getPropertyValue(name).trim() || fallback;
  return {
    kanit: read("--font-wrap-kanit", "Kanit, sans-serif"),
    bodoni: read("--font-wrap-bodoni", "'Bodoni Moda', serif"),
    alexBrush: read("--font-wrap-alex-brush", "'Alex Brush', cursive"),
    sriracha: read("--font-wrap-sriracha", "Sriracha, cursive"),
  };
}

/** Waits (up to 5 s) for every face the cards use, Thai glyphs included. */
export async function loadShareCardFonts(fonts: ShareCardFonts): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const thai = "บ้านค่ายลานเกียร์ขอบคุณ";
  const faces = [
    [`400 20px ${fonts.kanit}`, thai],
    [`500 20px ${fonts.kanit}`, thai],
    [`600 20px ${fonts.kanit}`, thai],
    [`900 20px ${fonts.bodoni}`, "WRAP 26"],
    [`italic 900 20px ${fonts.bodoni}`, "memories"],
    [`400 20px ${fonts.alexBrush}`, "Larngear"],
    [`400 20px ${fonts.sriracha}`, thai],
  ] as const;
  await Promise.race([
    Promise.all(
      faces.map(([font, text]) =>
        document.fonts.load(font, text).catch(() => []),
      ),
    ),
    new Promise((resolve) => setTimeout(resolve, 5000)),
  ]);
}

function loadImage(
  url: string | null,
  crossOrigin = false,
): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 10000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

/* ------------------------------------------------------------------ */
/* Small drawing helpers                                               */
/* ------------------------------------------------------------------ */

function fmt(value: number): string {
  return Math.trunc(value).toLocaleString("en-US");
}

/** Repeatable pseudo-random numbers, so a card looks the same every time. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function rad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Rounded rectangle; `r` is one radius or [top-left, top-right, bottom-right, bottom-left]. */
function roundRectPath(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | [number, number, number, number],
) {
  const [tl, tr, br, bl] = typeof r === "number" ? [r, r, r, r] : r;
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.arcTo(x + w, y, x + w, y + h, tr);
  ctx.arcTo(x + w, y + h, x, y + h, br);
  ctx.arcTo(x, y + h, x, y, bl);
  ctx.arcTo(x, y, x + w, y, tl);
  ctx.closePath();
}

/** Runs `draw` with the origin moved to (x, y) and turned by `degrees`. */
function at(ctx: Ctx, x: number, y: number, degrees: number, draw: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rad(degrees));
  draw();
  ctx.restore();
}

/** Sets the font, shrinking it until `text` fits in `maxWidth`. */
function fitFont(
  ctx: Ctx,
  text: string,
  build: (size: number) => string,
  size: number,
  maxWidth: number,
): number {
  let current = size;
  ctx.font = build(current);
  while (current > 6 && textWidth(text, build(current)) > maxWidth) {
    current -= 1;
    ctx.font = build(current);
  }
  return current;
}

/** Sets the font (fitted to `maxWidth` when given) and returns the text width. */
function setFont(
  ctx: Ctx,
  font: string,
  value: string,
  maxWidth?: number,
): number {
  ctx.font = font;
  const match = /^(.*?)(\d+(?:\.\d+)?)px(.*)$/.exec(font);
  if (!maxWidth || !match) return textWidth(value, font);
  const build = (size: number) => `${match[1]}${size}px${match[3]}`;
  const size = fitFont(ctx, value, build, Number(match[2]), maxWidth);
  return textWidth(value, build(size));
}

function text(
  ctx: Ctx,
  value: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: "left" | "center" | "right" = "left",
  maxWidth?: number,
): number {
  const width = setFont(ctx, font, value, maxWidth);
  ctx.fillStyle = color;
  // Never "center" or "right": iPhones misplace Thai text (see text-width.ts).
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(value, alignedLeft(x, width, align), y);
  return width;
}

/** Same as setFont, for when only the width matters. */
function measure(ctx: Ctx, value: string, font: string, maxWidth?: number) {
  return setFont(ctx, font, value, maxWidth);
}

/** The four-point sparkle star of the Wrap design. */
function sparkle(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  color: string,
  glow = r,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = color;
  ctx.shadowBlur = glow;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.16, -r * 0.16, r, 0);
  ctx.quadraticCurveTo(r * 0.16, r * 0.16, 0, r);
  ctx.quadraticCurveTo(-r * 0.16, r * 0.16, -r, 0);
  ctx.quadraticCurveTo(-r * 0.16, -r * 0.16, 0, -r);
  ctx.fill();
  ctx.restore();
}

/** Fills the whole story, side bands included, with the current fillStyle. */
function fillBackground(ctx: Ctx) {
  ctx.fillRect(
    -SHARE_CARD_BLEED,
    0,
    SHARE_CARD_WIDTH + 2 * SHARE_CARD_BLEED,
    SHARE_CARD_HEIGHT,
  );
}

function starDots(ctx: Ctx, seed: number, count: number) {
  const random = seeded(seed);
  ctx.save();
  for (let index = 0; index < count; index += 1) {
    const x =
      -SHARE_CARD_BLEED + random() * (SHARE_CARD_WIDTH + 2 * SHARE_CARD_BLEED);
    const y = random() * SHARE_CARD_HEIGHT;
    const r = 0.5 + random() * 1.2;
    ctx.globalAlpha = 0.25 + random() * 0.55;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function constellation(
  ctx: Ctx,
  img: HTMLImageElement | null | undefined,
  x: number,
  y: number,
  w: number,
  alpha: number,
) {
  if (!img) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, x, y, w, (w * img.height) / img.width);
  ctx.restore();
}

/**
 * The house poster in a circle (or oval), cropped like the leaderboard's
 * HouseLogo: tall posters fill the width, square ones zoom in on the face.
 */
function housePicture(
  ctx: Ctx,
  img: HTMLImageElement,
  themeKey: string | null,
  cx: number,
  cy: number,
  rx: number,
  ry = rx,
) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();
  const boxW = rx * 2;
  const boxH = ry * 2;
  const left = cx - rx;
  const top = cy - ry;
  if (themeKey && TALL_HOUSE_PICTURES.has(themeKey)) {
    const scale = Math.max(boxW / img.width, boxH / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, left + (boxW - w) / 2, top + (boxH - h) * 0.22, w, h);
  } else {
    const side = Math.max(boxW, boxH) * 1.9;
    const originX = left + boxW * 0.5;
    const originY = top + boxH * 0.3;
    ctx.drawImage(img, originX - side * 0.5, originY - side * 0.3, side, side);
  }
  ctx.restore();
}

/** Draws `img` centred on (cx, cy), fitted inside a `size` box. */
function mascot(
  ctx: Ctx,
  img: HTMLImageElement | null | undefined,
  cx: number,
  cy: number,
  size: number,
) {
  if (!img) return;
  const scale = Math.min(size / img.width, size / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}

/** Draws `img` to fill the box, cropping the overflow (CSS object-fit: cover). */
function coverImage(
  ctx: Ctx,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.max(w / img.width, h / img.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(
    img,
    (img.width - sw) / 2,
    (img.height - sh) / 2,
    sw,
    sh,
    x,
    y,
    w,
    h,
  );
}

function tape(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  deg = 0,
  color = "rgba(240,233,214,.78)",
) {
  at(ctx, x, y, deg, () => {
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = "rgba(255,255,255,.3)";
    ctx.lineWidth = 1;
    ctx.strokeRect(-w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1);
  });
}

const YELLOW_TAPE = "rgba(240,214,130,.82)";

function paperClip(ctx: Ctx, x: number, y: number, deg: number) {
  at(ctx, x, y, deg, () => {
    ctx.strokeStyle = "#9C9FB4";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    roundRectPath(ctx, -8, -26, 16, 52, 8);
    ctx.stroke();
    roundRectPath(ctx, -4, -18, 8, 36, 4);
    ctx.stroke();
  });
}

function shadowed(ctx: Ctx, blur: number, offsetY: number, color: string) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = offsetY;
}

function noShadow(ctx: Ctx) {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

/** "WRAP 26" in two colours, starting at `left` or centred on `cx`. */
function wrapTitle(
  ctx: Ctx,
  fonts: ShareCardFonts,
  x: number,
  baseline: number,
  size: number,
  maxWidth: number,
  wrapColor: string,
  yearColor: string,
  align: "center" | "left" = "center",
) {
  const build = (px: number) => `900 ${px}px ${fonts.bodoni}`;
  const font = build(fitFont(ctx, "WRAP 26", build, size, maxWidth));
  const wrapWidth = textWidth("WRAP ", font);
  const total = textWidth("WRAP 26", font);
  const left = align === "center" ? x - total / 2 : x;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = wrapColor;
  ctx.fillText("WRAP ", left, baseline);
  ctx.fillStyle = yearColor;
  ctx.fillText("26", left + wrapWidth, baseline);
}

/** A polaroid with a memory photo (or a soft placeholder) and a strip of tape. */
function polaroid(
  ctx: Ctx,
  fonts: ShareCardFonts,
  photo: HTMLImageElement | null,
  w: number,
  h: number,
  photoH: number,
  placeholder: [string, string],
  tapeColor: string,
  caption?: string,
) {
  const x = -w / 2;
  const y = -h / 2;
  ctx.save();
  shadowed(ctx, 14, 5, "rgba(8,10,40,.35)");
  ctx.fillStyle = "#FDFDF8";
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  const inset = 9;
  const px = x + inset;
  const py = y + inset;
  const pw = w - inset * 2;
  if (photo) {
    coverImage(ctx, photo, px, py, pw, photoH);
  } else {
    const fill = ctx.createLinearGradient(0, py, 0, py + photoH);
    fill.addColorStop(0, placeholder[0]);
    fill.addColorStop(1, placeholder[1]);
    ctx.fillStyle = fill;
    ctx.fillRect(px, py, pw, photoH);
    text(
      ctx,
      "รูปจากพี่ ๆ",
      0,
      py + photoH / 2 + 5,
      `400 13px ${fonts.kanit}`,
      "#5A4E9A",
      "center",
    );
  }
  if (caption) {
    text(
      ctx,
      caption,
      0,
      y + h - 13,
      `400 18px ${fonts.sriracha}`,
      NAVY,
      "center",
      w - 20,
    );
  }
  tape(ctx, 0, y + 2, 54, 20, -2, tapeColor);
}

/* ------------------------------------------------------------------ */
/* Stats shared by the designs                                          */
/* ------------------------------------------------------------------ */

function passportLeft(slide: WrapShareCardSlide): number | null {
  if (slide.passportEarned === null || slide.passportTotal === null)
    return null;
  return Math.max(0, slide.passportTotal - slide.passportEarned);
}

function dash(value: number | null, format = fmt): string {
  return value === null ? "–" : format(value);
}

/* ------------------------------------------------------------------ */
/* 15B · stars: a fan of stat cards and three polaroids                */
/* ------------------------------------------------------------------ */

interface FanCard {
  value: string;
  lines: [string, string];
  mascot?: HTMLImageElement | null;
  photo?: HTMLImageElement | null;
}

const FAN_W = 125;
const FAN_H = 196;

function fanSideCard(
  ctx: Ctx,
  fonts: ShareCardFonts,
  card: FanCard,
  side: "left" | "right",
) {
  const x = -FAN_W / 2;
  const y = -FAN_H / 2;
  ctx.save();
  shadowed(ctx, 18, 8, "rgba(10,8,40,.5)");
  roundRectPath(ctx, x, y, FAN_W, FAN_H, 14);
  const fill = ctx.createLinearGradient(0, y, 0, y + FAN_H);
  fill.addColorStop(0, "#634BCB");
  fill.addColorStop(1, "#553FB6");
  ctx.fillStyle = fill;
  ctx.fill();
  noShadow(ctx);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,.07)";
  for (let dy = y + 6; dy < y + FAN_H; dy += 9) {
    for (let dx = x + 6; dx < x + FAN_W; dx += 9) {
      ctx.beginPath();
      ctx.arc(dx, dy, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const glow = ctx.createLinearGradient(0, y + FAN_H - 70, 0, y + FAN_H);
  glow.addColorStop(0, "rgba(160,205,245,0)");
  glow.addColorStop(1, "rgba(160,205,245,.6)");
  ctx.fillStyle = glow;
  ctx.fillRect(x, y + FAN_H - 70, FAN_W, 70);

  // The picture circle at the bottom, partly hidden behind the middle card.
  const cy = y + 152;
  ctx.beginPath();
  ctx.arc(0, cy, 40, 0, Math.PI * 2);
  const disc = ctx.createRadialGradient(0, cy - 12, 6, 0, cy, 40);
  disc.addColorStop(0, "#F7F2FE");
  disc.addColorStop(1, "#DCD1F6");
  ctx.fillStyle = disc;
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (card.photo) circlePhoto(ctx, card.photo, 0, cy, 40);
  else mascot(ctx, card.mascot, 0, cy + 2, 66);
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#F6F2FF";
  ctx.stroke();
  ctx.restore();

  roundRectPath(ctx, x, y, FAN_W, FAN_H, 14);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(190,175,245,.95)";
  ctx.stroke();

  // Only the outer ~66 px of a side card shows beside the middle card.
  const align = side === "left" ? "left" : "right";
  const tx = side === "left" ? x + 12 : x + FAN_W - 12;
  text(
    ctx,
    card.value,
    tx,
    y + 62,
    `900 56px ${fonts.bodoni}`,
    CREAM,
    align,
    54,
  );
  text(
    ctx,
    card.lines[0],
    tx,
    y + 84,
    `500 15px ${fonts.kanit}`,
    CREAM,
    align,
    56,
  );
  text(
    ctx,
    card.lines[1],
    tx,
    y + 103,
    `500 15px ${fonts.kanit}`,
    CREAM,
    align,
    56,
  );
}

function fanCenterCard(
  ctx: Ctx,
  fonts: ShareCardFonts,
  card: FanCard,
  slide: WrapShareCardSlide,
  images: ShareCardImages,
) {
  const x = -FAN_W / 2;
  const y = -FAN_H / 2;
  ctx.save();
  shadowed(ctx, 26, 6, "rgba(255,230,190,.35)");
  roundRectPath(ctx, x, y, FAN_W, FAN_H, 14);
  const fill = ctx.createLinearGradient(0, y, 0, y + FAN_H);
  fill.addColorStop(0, "#FFF0B2");
  fill.addColorStop(0.55, "#FCE0D6");
  fill.addColorStop(1, "#F6CEE4");
  ctx.fillStyle = fill;
  ctx.fill();
  noShadow(ctx);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#FFF8E8";
  ctx.stroke();
  ctx.restore();

  text(
    ctx,
    card.value,
    0,
    y + 54,
    `900 56px ${fonts.bodoni}`,
    INK,
    "center",
    FAN_W - 20,
  );
  text(
    ctx,
    card.lines[0],
    0,
    y + 76,
    `500 15px ${fonts.kanit}`,
    INK,
    "center",
    FAN_W - 14,
  );
  text(
    ctx,
    card.lines[1],
    0,
    y + 96,
    `500 15px ${fonts.kanit}`,
    INK,
    "center",
    FAN_W - 14,
  );

  const cy = y + 147;
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, cy, 42, 0, Math.PI * 2);
  const disc = ctx.createRadialGradient(0, cy - 14, 6, 0, cy, 42);
  disc.addColorStop(0, "#EEE5FA");
  disc.addColorStop(1, "#CDB8F0");
  ctx.fillStyle = disc;
  ctx.fill();
  ctx.restore();
  if (images.house) {
    housePicture(ctx, images.house, slide.houseThemeKey, 0, cy, 39);
  } else {
    sparkle(ctx, 0, cy, 14, "#FFF6D8", 8);
  }
  ctx.beginPath();
  ctx.arc(0, cy, 42, 0, Math.PI * 2);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "#FFF9EF";
  ctx.stroke();
}

function drawStarsCard(
  ctx: Ctx,
  slide: WrapShareCardSlide,
  fonts: ShareCardFonts,
  images: ShareCardImages,
) {
  const H = SHARE_CARD_HEIGHT;
  const house = slide.houseName;

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#201D57");
  sky.addColorStop(0.5, "#2C2A6D");
  sky.addColorStop(1, "#3A3A8E");
  ctx.fillStyle = sky;
  fillBackground(ctx);
  const haze = ctx.createRadialGradient(201, 560, 10, 201, 560, 300);
  haze.addColorStop(0, "rgba(125,95,165,.55)");
  haze.addColorStop(1, "rgba(125,95,165,0)");
  ctx.fillStyle = haze;
  fillBackground(ctx);
  const halo = ctx.createRadialGradient(201, 170, 10, 201, 170, 210);
  halo.addColorStop(0, "rgba(150,140,230,.35)");
  halo.addColorStop(1, "rgba(150,140,230,0)");
  ctx.fillStyle = halo;
  fillBackground(ctx);
  starDots(ctx, 15, 46);

  const [constellationA, constellationB] = images.constellations;
  constellation(ctx, constellationA, 0, 222, 115, 0.5);
  constellation(ctx, constellationB, 288, 222, 114, 0.5);

  sparkle(ctx, 31, 52, 10, "#B98AD8", 8);
  sparkle(ctx, 305, 46, 6, "#E8D27A", 5);
  sparkle(ctx, 370, 122, 11, "#E39AC8", 6);
  sparkle(ctx, 25, 806, 6, "#DADAF2", 4);
  sparkle(ctx, 378, 806, 9, "#E39AC8", 6);

  ctx.save();
  ctx.shadowColor = "rgba(254,255,237,.55)";
  ctx.shadowBlur = 18;
  text(
    ctx,
    "Larngear",
    201,
    124,
    `400 100px ${fonts.alexBrush}`,
    CREAM,
    "center",
    360,
  );
  wrapTitle(ctx, fonts, 201, 202, 78, 338, CREAM, PINK);
  ctx.restore();
  text(
    ctx,
    `บ้าน${house} · ค่ายลานเกียร์`,
    201,
    240,
    `500 17px ${fonts.kanit}`,
    LAVENDER,
    "center",
    230,
  );

  // The fan of stat cards. The house rank sits in the middle.
  const [sheep, starCreatures, crab, dolphins] = DESIGN_MASCOTS.stars.map(
    (key) => images.mascots[key],
  );
  let center: FanCard | null = null;
  if (slide.rank !== null) {
    center = {
      value: String(slide.rank),
      lines: [
        "อันดับบ้าน",
        slide.rankPoints !== null ? `${fmt(slide.rankPoints)} คะแนน` : "",
      ],
    };
  } else if (slide.gamePoints !== null) {
    center = { value: fmt(slide.gamePoints), lines: ["คะแนน", "มินิเกม"] };
  }

  // Always four side cards: when a number is missing (no passport in the
  // admin preview, a hidden slide), the next stat takes its place.
  const pool: Array<FanCard> = [];
  if (slide.days !== null)
    pool.push({
      value: fmt(slide.days),
      lines: ["วันที่อยู่", "ด้วยกัน"],
      mascot: sheep,
    });
  if (slide.badges !== null)
    pool.push({
      value: fmt(slide.badges),
      lines: ["badges", "ที่ได้"],
      mascot: starCreatures,
    });
  if (slide.passportEarned !== null && slide.passportTotal !== null)
    pool.push({
      value: fmt(slide.passportEarned),
      lines: [`จาก ${slide.passportTotal}`, "แสตมป์"],
      mascot: crab,
    });
  if (slide.letters !== null)
    pool.push({
      value: fmt(slide.letters),
      lines: ["จดหมาย", "บนต้นไม้"],
      mascot: dolphins,
    });
  if (slide.gamePoints !== null && slide.rank !== null)
    pool.push({
      value: fmt(slide.gamePoints),
      lines: ["คะแนน", "มินิเกม"],
      mascot: crab,
    });
  pool.push({ value: "∞", lines: ["ความ", "ทรงจำ"], mascot: sheep });
  const sideCards = pool.slice(0, 4).map((card, index) => ({
    ...card,
    // The polaroids use photos 0-2; the circles use the next ones.
    photo: photoAt(images, 3 + index),
  }));
  const left = sideCards.slice(0, 2);
  const right = sideCards.slice(2);

  const fanY = 388;
  const place = (k: number) => ({
    x: 201 + k * 66,
    y: fanY + (Math.abs(k) === 1 ? 12 : Math.abs(k) === 2 ? 32 : 0),
    deg: k * 8,
  });
  // The card nearest the middle is the last of each side's list.
  const leftSlots = left.map((card, index) => ({
    card,
    k: -(left.length - index),
  }));
  const rightSlots = right.map((card, index) => ({ card, k: index + 1 }));
  const sideSlots = [...leftSlots, ...rightSlots].sort(
    (a, b) => Math.abs(b.k) - Math.abs(a.k),
  );
  for (const { card, k } of sideSlots) {
    const p = place(k);
    at(ctx, p.x, p.y, p.deg, () =>
      fanSideCard(ctx, fonts, card, k < 0 ? "left" : "right"),
    );
  }
  if (center) {
    const centerCard = center;
    at(ctx, 201, fanY, 0, () =>
      fanCenterCard(ctx, fonts, centerCard, slide, images),
    );
  }

  // Three polaroids of house memories (the middle one on top).
  const [photoA, photoB, photoC] = [0, 1, 2].map((index) =>
    photoAt(images, index),
  );
  at(ctx, 72, 642, -5, () =>
    polaroid(
      ctx,
      fonts,
      photoB ?? null,
      136,
      164,
      122,
      ["#F8CFE6", "#FCE3B8"],
      YELLOW_TAPE,
    ),
  );
  at(ctx, 331, 646, 5, () =>
    polaroid(
      ctx,
      fonts,
      photoC ?? null,
      136,
      164,
      122,
      ["#E3CDF6", "#F1D3EE"],
      YELLOW_TAPE,
    ),
  );
  at(ctx, 201, 662, -1, () =>
    polaroid(
      ctx,
      fonts,
      photoA ?? null,
      136,
      164,
      122,
      ["#FCE1B0", "#F8BFD6"],
      YELLOW_TAPE,
    ),
  );

  ctx.save();
  ctx.shadowColor = "rgba(253,211,235,.9)";
  ctx.shadowBlur = 14;
  text(
    ctx,
    "see you among the stars",
    201,
    800,
    `400 40px ${fonts.alexBrush}`,
    "#FFFFFF",
    "center",
    320,
  );
  ctx.restore();
  text(
    ctx,
    "#LarngearWrap26",
    201,
    846,
    `500 16px ${fonts.kanit}`,
    LAVENDER,
    "center",
  );
}

/* ------------------------------------------------------------------ */
/* 15C · scrapbook: tickets, a tally sheet and a purple envelope        */
/* ------------------------------------------------------------------ */

/** A ticket outline with a round notch in the middle of both short sides. */
function ticketPath(ctx: Ctx, w: number, h: number, notch: number) {
  const x = -w / 2;
  const y = -h / 2;
  const r = 6;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, -notch);
  ctx.arc(x + w, 0, notch, -Math.PI / 2, Math.PI / 2, true);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, notch);
  ctx.arc(x, 0, notch, Math.PI / 2, -Math.PI / 2, true);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/** A postage stamp with punched edges, drawn on its own small canvas. */
function stampCanvas(
  slide: WrapShareCardSlide,
  images: ShareCardImages,
  scale: number,
): HTMLCanvasElement {
  const w = 72;
  const h = 84;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.scale(scale, scale);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "destination-out";
  const hole = 3;
  for (let x = 0; x <= w; x += 8) {
    for (const y of [0, h]) {
      ctx.beginPath();
      ctx.arc(x + 4, y, hole, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let y = 0; y <= h; y += 8) {
    for (const x of [0, w]) {
      ctx.beginPath();
      ctx.arc(x, y + 4, hole, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#3D3B8F";
  ctx.fillRect(8, 8, w - 16, h - 16);
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, 22, 28, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#FFF8E6";
  ctx.fill();
  if (images.house) {
    housePicture(ctx, images.house, slide.houseThemeKey, w / 2, h / 2, 20, 26);
  }
  return canvas;
}

/** A round badge with a wavy edge. */
function scallopPath(ctx: Ctx, r: number, bumps: number, depth: number) {
  ctx.beginPath();
  const steps = bumps * 12;
  for (let index = 0; index <= steps; index += 1) {
    const angle = (index / steps) * Math.PI * 2;
    const radius = r + depth * Math.cos(angle * bumps);
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** A handwritten line with a pen underline. */
function penLine(
  ctx: Ctx,
  fonts: ShareCardFonts,
  value: string,
  x: number,
  y: number,
  size: number,
  maxWidth: number,
) {
  const width = measure(
    ctx,
    value,
    `400 ${size}px ${fonts.sriracha}`,
    maxWidth,
  );
  ctx.fillStyle = NAVY;
  ctx.textAlign = "left";
  ctx.fillText(value, x, y);
  ctx.strokeStyle = "rgba(42,43,120,.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 2, y + 7);
  ctx.lineTo(x + width + 4, y + 7);
  ctx.stroke();
}

function drawScrapbookCard(
  ctx: Ctx,
  slide: WrapShareCardSlide,
  fonts: ShareCardFonts,
  images: ShareCardImages,
  scale: number,
) {
  const H = SHARE_CARD_HEIGHT;
  const house = slide.houseName;

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#2A2E73");
  sky.addColorStop(1, "#22265F");
  ctx.fillStyle = sky;
  fillBackground(ctx);
  starDots(ctx, 26, 24);
  const [constellationA, constellationB] = images.constellations;
  constellation(ctx, constellationA, -10, 110, 120, 0.3);
  constellation(ctx, constellationB, 296, 14, 104, 0.35);
  sparkle(ctx, 25, 26, 7, "#F4A6CB", 6);
  sparkle(ctx, 192, 36, 10, "#A58BE0", 6);
  sparkle(ctx, 26, 222, 11, "#F4A6CB", 8);

  // The open flap of the envelope points up behind everything else. It shows
  // between the papers and beside them, down to the pocket's opening.
  ctx.beginPath();
  ctx.moveTo(10, 700);
  ctx.lineTo(10, 584);
  ctx.arcTo(181, 236, 398, 562, 16);
  ctx.lineTo(398, 562);
  ctx.lineTo(398, 700);
  ctx.closePath();
  const flap = ctx.createLinearGradient(0, 240, 0, 640);
  flap.addColorStop(0, "#A78FE6");
  flap.addColorStop(0.7, "#B79CE8");
  flap.addColorStop(1, "#CFA3D6");
  ctx.fillStyle = flap;
  ctx.fill();

  // "Larngear memories" card.
  at(ctx, 173, 143, -2.5, () => {
    const x = -136;
    const y = -93;
    ctx.save();
    shadowed(ctx, 16, 6, "rgba(8,10,40,.4)");
    ctx.fillStyle = "#F5EFE0";
    ctx.fillRect(x, y, 272, 186);
    noShadow(ctx);
    ctx.strokeStyle = "rgba(160,140,110,.1)";
    ctx.lineWidth = 1;
    for (let ly = y + 4; ly < y + 186; ly += 5) {
      ctx.beginPath();
      ctx.moveTo(x, ly);
      ctx.lineTo(x + 272, ly);
      ctx.stroke();
    }
    ctx.restore();
    text(
      ctx,
      "Larngear",
      x + 22,
      y + 62,
      `400 46px ${fonts.alexBrush}`,
      NAVY,
      "left",
      170,
    );
    text(
      ctx,
      "memories",
      x + 26,
      y + 101,
      `italic 900 40px ${fonts.bodoni}`,
      NAVY,
      "left",
      150,
    );
    at(ctx, x + 26, y + 140, -3, () => {
      const days =
        slide.days !== null
          ? `${fmt(slide.days)} วันที่เราได้อยู่ด้วยกัน`
          : "วันที่เราได้อยู่ด้วยกัน";
      penLine(ctx, fonts, days, 0, 0, 18, 160);
      penLine(ctx, fonts, "สู่บ้านเดียวกัน ♡", 2, 27, 18, 160);
    });
  });
  const [crab, starCreatures, cat] = DESIGN_MASCOTS.scrapbook.map(
    (key) => images.mascots[key],
  );
  mascot(ctx, crab, 112, 44, 66);
  mascot(ctx, starCreatures, 360, 52, 76);

  paperClip(ctx, 228, 168, -35);

  // Pink "TICKET".
  const ticketNumber = String(
    Math.trunc(slide.rankPoints ?? slide.gamePoints ?? 26),
  ).padStart(6, "0");
  at(ctx, 318, 146, 8, () => {
    ctx.save();
    shadowed(ctx, 12, 5, "rgba(8,10,40,.4)");
    ticketPath(ctx, 160, 84, 10);
    ctx.fillStyle = "#F6AACB";
    ctx.fill();
    ctx.restore();
    roundRectPath(ctx, -70, -33, 130, 66, 5);
    ctx.strokeStyle = "rgba(160,70,115,.7)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, "TICKET", -14, 11, `900 30px ${fonts.bodoni}`, INK, "center", 92);
    at(ctx, 54, 0, 90, () => {
      text(
        ctx,
        ticketNumber,
        0,
        4,
        `500 11px ${fonts.kanit}`,
        INK,
        "center",
        58,
      );
    });
  });

  // Mint "see you again" ticket.
  at(ctx, 305, 228, 3, () => {
    ctx.save();
    shadowed(ctx, 12, 5, "rgba(8,10,40,.4)");
    ticketPath(ctx, 170, 92, 10);
    ctx.fillStyle = "#B9F3E8";
    ctx.fill();
    ctx.restore();
    roundRectPath(ctx, -74, -37, 144, 74, 5);
    ctx.strokeStyle = "rgba(70,130,122,.8)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, "ตั๋วของน้อง", -64, -20, `500 11px ${fonts.kanit}`, INK);
    text(
      ctx,
      "แล้วเจอกันใหม่!",
      -66,
      9,
      `600 23px ${fonts.kanit}`,
      INK,
      "left",
      132,
    );
    text(ctx, "Larngear 27", -64, 30, `400 12px ${fonts.kanit}`, INK);
  });
  tape(ctx, 186, 222, 80, 28, -28, YELLOW_TAPE);

  // Pink tally sheet. Like the notebook page, it is long enough to end deep
  // inside the envelope, so no bottom edge shows in the opening.
  at(ctx, 112, 412, -5, () => {
    const x = -104;
    const y = -165;
    ctx.save();
    shadowed(ctx, 16, 6, "rgba(8,10,40,.35)");
    ctx.fillStyle = "#FCE6F2";
    ctx.fillRect(x, y, 208, 470);
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    text(ctx, "ปี", 132, 32, `400 12px ${fonts.kanit}`, NAVY);
    text(ctx, "2026", 152, 35, `italic 900 19px ${fonts.bodoni}`, NAVY);
    ctx.beginPath();
    ctx.ellipse(173, 28, 29, 15, rad(-4), 0, Math.PI * 2);
    ctx.strokeStyle = "#7A68C8";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.strokeStyle = "#BBA8EC";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(14, 48, 182, 32);
    text(ctx, "ชื่อ", 22, 70, `400 12px ${fonts.kanit}`, NAVY);
    text(
      ctx,
      `บ้าน${house}`,
      44,
      71,
      `400 20px ${fonts.sriracha}`,
      NAVY,
      "left",
      146,
    );

    ctx.fillStyle = "#BFA4EE";
    ctx.fillRect(14, 88, 182, 22);
    text(ctx, "จำนวน", 20, 104, `500 12px ${fonts.kanit}`, NAVY);
    text(ctx, "รายการ", 78, 104, `500 12px ${fonts.kanit}`, NAVY);

    const rows: Array<[string, string]> = [];
    if (slide.days !== null) rows.push([fmt(slide.days), "วันที่อยู่ด้วยกัน"]);
    if (slide.badges !== null)
      rows.push([fmt(slide.badges), "badges ที่เก็บได้"]);
    if (slide.passportEarned !== null && slide.passportTotal !== null)
      rows.push([
        `${slide.passportEarned}/${slide.passportTotal}`,
        "แสตมป์พาสปอร์ต",
      ]);
    if (slide.letters !== null)
      rows.push([fmt(slide.letters), "จดหมายบนต้นไม้"]);
    if (slide.gamePoints !== null)
      rows.push([fmt(slide.gamePoints), "คะแนนมินิเกม"]);
    if (slide.rank !== null)
      rows.push([
        String(slide.rank),
        slide.rankTotal !== null
          ? `อันดับบ้าน (จาก ${slide.rankTotal})`
          : "อันดับบ้าน",
      ]);
    rows.push(["∞", "ความทรงจำ"]);

    const rowH = 26.5;
    ctx.strokeStyle = "#C9B8EE";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(70, 88);
    ctx.lineTo(70, 110 + rowH * rows.length);
    ctx.stroke();
    rows.forEach(([value, label], index) => {
      const top = 110 + rowH * index;
      text(
        ctx,
        value,
        64,
        top + 19,
        `500 13px ${fonts.kanit}`,
        NAVY,
        "right",
        50,
      );
      text(
        ctx,
        label,
        78,
        top + 19,
        `400 13px ${fonts.kanit}`,
        NAVY,
        "left",
        116,
      );
      ctx.strokeStyle = "#C9B8EE";
      ctx.beginPath();
      ctx.moveTo(14, top + rowH);
      ctx.lineTo(196, top + rowH);
      ctx.stroke();
    });
    ctx.restore();
  });

  // Spiral notebook page with a polaroid.
  at(ctx, 312, 452, 5, () => {
    const x = -91;
    const y = -182;
    ctx.save();
    shadowed(ctx, 16, 6, "rgba(8,10,40,.35)");
    ctx.fillStyle = "#FBFBF8";
    ctx.fillRect(x, y, 182, 470);
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = "#D3C7F2";
    ctx.lineWidth = 1;
    for (let ly = 70; ly < 470; ly += 30) {
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(182, ly);
      ctx.stroke();
    }
    ctx.fillStyle = INK;
    for (let index = 0; index < 11; index += 1) {
      ctx.beginPath();
      ctx.arc(16 + index * 15, 15, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    const lines = [`เพื่อนใหม่ทั้งบ้าน${house}`];
    if (slide.letters !== null)
      lines.push(`จดหมายตั้ง ${fmt(slide.letters)} ฉบับ`);
    if (slide.badges !== null)
      lines.push(`ได้มา ${fmt(slide.badges)} badges เลย!`);
    if (slide.passportEarned !== null && slide.passportTotal !== null)
      lines.push(
        `เก็บแสตมป์ ${slide.passportEarned}/${slide.passportTotal} ดวง`,
      );
    if (slide.gamePoints !== null)
      lines.push(`มินิเกม ${fmt(slide.gamePoints)} คะแนน`);
    lines.slice(0, 3).forEach((line, index) => {
      text(
        ctx,
        line,
        12,
        63 + index * 30,
        `400 17px ${fonts.sriracha}`,
        NAVY,
        "left",
        162,
      );
    });
    ctx.restore();
  });
  paperClip(ctx, 380, 292, 4);
  at(ctx, 280, 518, 3, () =>
    polaroid(
      ctx,
      fonts,
      photoAt(images, 0),
      156,
      188,
      134,
      ["#E3CDF6", "#F1D3EE"],
      YELLOW_TAPE,
      `บ้าน${house}`,
    ),
  );

  // The cat peeks out from between the sheet and the pocket.
  mascot(ctx, cat, 136, 604, 100);

  // The papers get darker towards the bottom of the opening, so they look
  // like they go on down inside the envelope.
  ctx.beginPath();
  ctx.moveTo(10, 584);
  ctx.lineTo(206, 668);
  ctx.lineTo(398, 562);
  ctx.closePath();
  const depth = ctx.createLinearGradient(0, 590, 0, 668);
  depth.addColorStop(0, "rgba(60,40,120,0)");
  depth.addColorStop(1, "rgba(60,40,120,.38)");
  ctx.fillStyle = depth;
  ctx.fill();

  // Front pocket of the envelope.
  ctx.save();
  shadowed(ctx, 18, -4, "rgba(8,10,40,.35)");
  // A V-shaped opening: the side flaps meet low in the middle, so the
  // papers (and the polaroid caption) show above them.
  ctx.beginPath();
  ctx.moveTo(10, 584);
  ctx.lineTo(206, 668);
  ctx.lineTo(398, 562);
  ctx.lineTo(398, 860);
  ctx.lineTo(10, 864);
  ctx.closePath();
  const pocket = ctx.createLinearGradient(0, 562, 0, 864);
  pocket.addColorStop(0, "#CDB9F6");
  pocket.addColorStop(1, "#A487E6");
  ctx.fillStyle = pocket;
  ctx.fill();
  ctx.restore();
  // Light along the opening, faint folds of the bottom flap.
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(255,255,255,.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(10, 584);
  ctx.lineTo(206, 668);
  ctx.lineTo(398, 562);
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,.28)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10, 864);
  ctx.arcTo(206, 660, 398, 860, 18);
  ctx.lineTo(398, 860);
  ctx.stroke();

  // "Our camp in N days" badge.
  at(ctx, 61, 642, -8, () => {
    ctx.save();
    shadowed(ctx, 10, 4, "rgba(60,20,60,.3)");
    scallopPath(ctx, 40, 12, 2.6);
    ctx.fillStyle = "#F7AACB";
    ctx.fill();
    ctx.restore();
    text(ctx, "ค่ายเรา", 0, -2, `500 15px ${fonts.kanit}`, NAVY, "center", 66);
    text(
      ctx,
      slide.days !== null ? `ใน ${fmt(slide.days)} วัน` : "LG26",
      0,
      17,
      `500 15px ${fonts.kanit}`,
      NAVY,
      "center",
      66,
    );
  });

  const stamp = stampCanvas(slide, images, scale);
  at(ctx, 338, 662, 8, () => {
    ctx.save();
    shadowed(ctx, 8, 3, "rgba(40,20,80,.3)");
    ctx.drawImage(stamp, -36, -42, 72, 84);
    ctx.restore();
  });

  text(
    ctx,
    "Larngear",
    42,
    745,
    `400 104px ${fonts.alexBrush}`,
    "#24255F",
    "left",
    290,
  );
  ctx.save();
  ctx.shadowColor = "rgba(40,30,110,.35)";
  ctx.shadowBlur = 8;
  wrapTitle(ctx, fonts, 208, 810, 80, 330, "#24255F", "#FFF7E3");
  ctx.restore();

  sparkle(ctx, 225, 277, 6, "#FFE7A0", 6);
  sparkle(ctx, 20, 600, 7, "#FFE7A0", 6);
  sparkle(ctx, 322, 735, 7, "#FFE7A0", 6);
}

/* ------------------------------------------------------------------ */
/* cards · a set of collectible stat cards                              */
/* ------------------------------------------------------------------ */

interface CollectCard {
  w: number;
  h: number;
  spine: string;
  r: number;
  picture: (cx: number, cy: number, r: number) => void;
  body: (x: number, y: number) => void;
}

function collectCard(ctx: Ctx, fonts: ShareCardFonts, card: CollectCard) {
  const { w, h } = card;
  const x = -w / 2;
  const y = -h / 2;
  const spine = 22;
  const radii: [number, number, number, number] = [38, 14, 14, 14];

  ctx.save();
  shadowed(ctx, 20, 8, "rgba(10,8,40,.5)");
  roundRectPath(ctx, x, y, w, h, radii);
  ctx.fillStyle = "#5B46BC";
  ctx.fill();
  noShadow(ctx);
  ctx.clip();
  const fill = ctx.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, "#F6CDE6");
  fill.addColorStop(0.3, "#B79CEC");
  fill.addColorStop(0.55, "#6A52CA");
  fill.addColorStop(1, "#5843BA");
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  const shine = ctx.createLinearGradient(0, y + h - 50, 0, y + h);
  shine.addColorStop(0, "rgba(160,205,245,0)");
  shine.addColorStop(1, "rgba(160,205,245,.35)");
  ctx.fillStyle = shine;
  ctx.fillRect(x, y + h - 50, w, 50);
  ctx.fillStyle = "#ECE8F6";
  ctx.fillRect(x + w - spine, y, spine, h);
  ctx.fillStyle = "rgba(42,43,120,.12)";
  ctx.fillRect(x + w - spine, y, 1.5, h);
  ctx.restore();

  roundRectPath(ctx, x, y, w, h, radii);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255,255,255,.6)";
  ctx.stroke();

  at(ctx, x + w - spine / 2, y + 16, 90, () => {
    text(
      ctx,
      card.spine,
      0,
      4,
      `900 11px ${fonts.bodoni}`,
      NAVY,
      "left",
      h - 30,
    );
  });

  const bodyW = w - spine;
  const cx = x + bodyW * 0.42;
  const cy = y + card.r + 16;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, card.r, 0, Math.PI * 2);
  const disc = ctx.createRadialGradient(
    cx,
    cy - card.r * 0.3,
    4,
    cx,
    cy,
    card.r,
  );
  disc.addColorStop(0, "#FFF8FD");
  disc.addColorStop(1, "#DCCBF7");
  ctx.fillStyle = disc;
  ctx.fill();
  ctx.clip();
  card.picture(cx, cy, card.r);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, card.r, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#FFF6EC";
  ctx.stroke();

  card.body(x + 16, y);
}

/** A divider line inside a collectible card. */
function cardRule(ctx: Ctx, x: number, y: number, w: number) {
  ctx.strokeStyle = "rgba(254,255,237,.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
}

/** A big serif number with a small Thai word after it, e.g. "128 ฉบับ". */
function numberWithUnit(
  ctx: Ctx,
  fonts: ShareCardFonts,
  value: string,
  unit: string,
  x: number,
  y: number,
  size: number,
  unitSize: number,
  maxWidth: number,
) {
  const unitWidth = unit
    ? measure(ctx, unit, `600 ${unitSize}px ${fonts.kanit}`) + 5
    : 0;
  const valueWidth = text(
    ctx,
    value,
    x,
    y,
    `900 ${size}px ${fonts.bodoni}`,
    CREAM,
    "left",
    maxWidth - unitWidth,
  );
  if (unit)
    text(
      ctx,
      unit,
      x + valueWidth + 5,
      y,
      `600 ${unitSize}px ${fonts.kanit}`,
      CREAM,
    );
}

function drawCardsCard(
  ctx: Ctx,
  slide: WrapShareCardSlide,
  fonts: ShareCardFonts,
  images: ShareCardImages,
) {
  const H = SHARE_CARD_HEIGHT;
  const house = slide.houseName;
  const [starCreatures, sheep, cat, dolphins] = DESIGN_MASCOTS.cards.map(
    (key) => images.mascots[key],
  );

  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#211E58");
  sky.addColorStop(0.55, "#2B296B");
  sky.addColorStop(1, "#45408F");
  ctx.fillStyle = sky;
  fillBackground(ctx);
  const halo = ctx.createRadialGradient(201, 80, 10, 201, 80, 220);
  halo.addColorStop(0, "rgba(150,140,230,.3)");
  halo.addColorStop(1, "rgba(150,140,230,0)");
  ctx.fillStyle = halo;
  fillBackground(ctx);
  starDots(ctx, 41, 40);
  sparkle(ctx, 357, 64, 7, "#E8D27A", 6);
  sparkle(ctx, 29, 117, 6, "#8EFDEA", 6);
  sparkle(ctx, 387, 577, 7, "#F4A6CB", 6);
  sparkle(ctx, 18, 584, 5, "#DADAF2", 4);

  ctx.save();
  ctx.shadowColor = "rgba(254,255,237,.5)";
  ctx.shadowBlur = 14;
  // Two centred lines that never touch, whatever the script font's width.
  text(
    ctx,
    "Larngear",
    201,
    64,
    `400 58px ${fonts.alexBrush}`,
    CREAM,
    "center",
    230,
  );
  wrapTitle(ctx, fonts, 201, 111, 44, 230, CREAM, PINK);
  ctx.restore();

  const label = (value: string, x: number, y: number) =>
    text(ctx, value, x, y, `400 11px ${fonts.kanit}`, "rgba(254,255,237,.8)");
  const small = (value: string, x: number, y: number, maxWidth: number) =>
    text(ctx, value, x, y, `900 20px ${fonts.bodoni}`, CREAM, "left", maxWidth);

  // House card.
  at(ctx, 110, 243, -3, () =>
    collectCard(ctx, fonts, {
      w: 172,
      h: 236,
      r: 44,
      spine: "LARNGEAR WRAP 26",
      picture: (cx, cy, r) => {
        if (images.house)
          housePicture(ctx, images.house, slide.houseThemeKey, cx, cy, r);
      },
      body: (x, y) => {
        text(
          ctx,
          `บ้าน${house}`,
          x,
          y + 146,
          `600 26px ${fonts.kanit}`,
          CREAM,
          "left",
          128,
        );
        cardRule(ctx, x, y + 160, 128);
        label("คะแนน", x, y + 180);
        label("อันดับ", x + 76, y + 180);
        small(dash(slide.rankPoints), x, y + 205, 72);
        small(
          slide.rank !== null
            ? `${slide.rank}${slide.rankTotal !== null ? `/${slide.rankTotal}` : ""}`
            : "–",
          x + 76,
          y + 205,
          52,
        );
      },
    }),
  );

  // Badges card.
  const left = passportLeft(slide);
  at(ctx, 288, 262, 4, () =>
    collectCard(ctx, fonts, {
      w: 184,
      h: 232,
      r: 46,
      spine: "LARNGEAR WRAP 26",
      picture: (cx, cy, r) => {
        const photo = photoAt(images, 3);
        if (photo) circlePhoto(ctx, photo, cx, cy, r);
        else mascot(ctx, starCreatures, cx, cy + 2, r * 1.6);
      },
      body: (x, y) => {
        numberWithUnit(
          ctx,
          fonts,
          dash(slide.badges),
          "badges",
          x,
          y + 150,
          40,
          20,
          132,
        );
        cardRule(ctx, x, y + 162, 140);
        if (slide.passportEarned !== null && slide.passportTotal !== null) {
          label("พาสปอร์ต", x, y + 182);
          label("เหลืออีก", x + 86, y + 182);
          small(
            `${slide.passportEarned}/${slide.passportTotal}`,
            x,
            y + 207,
            80,
          );
          small(dash(left), x + 86, y + 207, 54);
        } else {
          // No passport (e.g. the admin preview): the mini-game score instead.
          label("คะแนนมินิเกม", x, y + 182);
          small(dash(slide.gamePoints), x, y + 207, 132);
        }
      },
    }),
  );

  const smallCard = (
    cx: number,
    cy: number,
    deg: number,
    photo: HTMLImageElement | null | undefined,
    picture: HTMLImageElement | null | undefined,
    value: string,
    unit: string,
    caption: string,
  ) =>
    at(ctx, cx, cy, deg, () =>
      collectCard(ctx, fonts, {
        w: 128,
        h: 176,
        r: 36,
        spine: "WRAP 26",
        // A house photo when there is one, otherwise a mascot.
        picture: (px, py, r) =>
          photo
            ? coverImage(ctx, photo, px - r, py - r, r * 2, r * 2)
            : mascot(ctx, picture, px, py + 2, r * 1.65),
        body: (x, y) => {
          numberWithUnit(ctx, fonts, value, unit, x, y + 122, 38, 18, 82);
          cardRule(ctx, x, y + 132, 92);
          text(
            ctx,
            caption,
            x,
            y + 154,
            `400 14px ${fonts.kanit}`,
            CREAM,
            "left",
            92,
          );
        },
      }),
    );
  const [photoA, photoB, photoC] = [0, 1, 2].map((index) =>
    photoAt(images, index),
  );
  smallCard(
    72,
    466,
    -5,
    photoA,
    sheep,
    dash(slide.days),
    "วัน",
    "ที่อยู่ด้วยกัน",
  );
  smallCard(201, 480, -2, photoB, cat, dash(slide.letters), "ฉบับ", "จดหมาย");
  smallCard(330, 466, 6, photoC, dolphins, "∞", "", "ความทรงจำ");

  // Summary lines.
  const lines: Array<[string, string]> = [];
  lines.push([
    `บ้าน${house}`,
    slide.rankPoints !== null
      ? `${fmt(slide.rankPoints)} คะแนน`
      : "ค่ายลานเกียร์",
  ]);
  if (slide.badges !== null)
    lines.push([`${fmt(slide.badges)} badges`, "สุดยอดนักล่าเหรียญ!"]);
  if (slide.passportEarned !== null && slide.passportTotal !== null)
    lines.push([
      `แสตมป์ ${slide.passportEarned}/${slide.passportTotal}`,
      left ? `อีกแค่ ${left} ก็ครบเล่ม` : "ครบเล่มแล้ว!",
    ]);
  if (slide.letters !== null)
    lines.push([`จดหมาย ${fmt(slide.letters)} ฉบับ`, "บนต้นคริสต์มาส"]);
  if (slide.days !== null)
    lines.push([`${fmt(slide.days)} วัน`, "ที่ได้อยู่ด้วยกัน"]);
  lines.slice(0, 5).forEach(([bold, light], index) => {
    const y = 620 + index * 40;
    const boldFont = `600 20px ${fonts.kanit}`;
    const lightFont = `400 14px ${fonts.kanit}`;
    const boldWidth = measure(ctx, bold, boldFont, 200);
    const lightWidth = measure(ctx, light, lightFont, 150);
    const start = 201 - (boldWidth + 12 + lightWidth) / 2;
    text(ctx, bold, start, y, boldFont, CREAM, "left", 200);
    text(
      ctx,
      light,
      start + boldWidth + 12,
      y,
      lightFont,
      "#CDB8F2",
      "left",
      150,
    );
  });

  ctx.beginPath();
  ctx.arc(44, 828, 22, 0, Math.PI * 2);
  ctx.fillStyle = "#B9A2F0";
  ctx.fill();
  sparkle(ctx, 44, 828, 11, NAVY, 0);
  text(
    ctx,
    "#LarngearWrap26",
    380,
    834,
    `500 15px ${fonts.kanit}`,
    LAVENDER,
    "right",
  );
}

/* ------------------------------------------------------------------ */

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not make the card picture"));
      }, "image/png");
    } catch (error) {
      // A photo from another site without CORS headers taints the canvas.
      reject(error);
    }
  });
}

function paint(
  design: WrapShareCardDesign,
  slide: WrapShareCardSlide,
  fonts: ShareCardFonts,
  images: ShareCardImages,
  scale: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = SHARE_CARD_EXPORT_WIDTH;
  canvas.height = SHARE_CARD_EXPORT_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  ctx.translate((SHARE_CARD_EXPORT_WIDTH - SHARE_CARD_WIDTH * scale) / 2, 0);
  ctx.scale(scale, scale);
  if (design === "stars") drawStarsCard(ctx, slide, fonts, images);
  else if (design === "scrapbook")
    drawScrapbookCard(ctx, slide, fonts, images, scale);
  else drawCardsCard(ctx, slide, fonts, images);
  return canvas;
}

const DESIGN_CONSTELLATIONS: Record<WrapShareCardDesign, Array<string>> = {
  stars: [
    "/images/wrap/v2/constellation-1.png",
    "/images/wrap/v2/constellation-3.png",
  ],
  scrapbook: [
    "/images/wrap/v2/constellation-2.png",
    "/images/wrap/v2/constellation-4.png",
  ],
  cards: [],
};

/**
 * Draws one card design and returns it as a PNG. Fonts must already be
 * loaded (see loadShareCardFonts). `photoUrls` are the memory photos to use,
 * in order. If a photo cannot be used on a canvas, the card is drawn again
 * with photo placeholders.
 */
export async function renderShareCard(
  design: WrapShareCardDesign,
  slide: WrapShareCardSlide,
  fonts: ShareCardFonts,
  photoUrls: ReadonlyArray<string>,
): Promise<Blob> {
  const scale = SHARE_CARD_SCALE;
  const mascotKeys = DESIGN_MASCOTS[design];
  const [house, photos, mascots, constellations] = await Promise.all([
    loadImage(
      slide.houseThemeKey ? `/images/houses/${slide.houseThemeKey}.png` : null,
    ),
    Promise.all(
      photoUrls
        .slice(0, SHARE_CARD_PHOTO_SLOTS[design])
        .map((url) => loadImage(url, true)),
    ),
    Promise.all(mascotKeys.map((key) => loadImage(MASCOT_URLS[key]))),
    Promise.all(DESIGN_CONSTELLATIONS[design].map((url) => loadImage(url))),
  ]);
  resetTextWidths();
  const images: ShareCardImages = {
    house,
    photos,
    mascots: Object.fromEntries(
      mascotKeys.map((key, index) => [key, mascots[index]]),
    ),
    constellations,
  };
  try {
    return await canvasToBlob(paint(design, slide, fonts, images, scale));
  } catch (error) {
    if (!images.photos.some(Boolean)) throw error;
    return canvasToBlob(
      paint(design, slide, fonts, { ...images, photos: [] }, scale),
    );
  }
}
