/**
 * Draws the share card on a canvas. Figma "Profile: Share (9:16)" (UI page,
 * 1397:2305). All positions are in Figma px, on a frame 402 px wide.
 */
import type { CamperProfile } from "@/types/camper";

/** Export size in px. */
export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;

const FRAME_WIDTH = 402;
const FRAME_HEIGHT = (FRAME_WIDTH * CARD_HEIGHT) / CARD_WIDTH;

const COLORS = {
  ink: "#081738",
  inkSoft: "rgba(8, 23, 56, 0.6)",
  cream: "#feffed",
  orange: "#ffa54a",
  peach: "#ffd8af",
  sky: "#b3cee9",
  indigo: "#3f3f95",
  stampLabel: "#1f2a6a",
  pill: "#171b4a",
  donePill: "#e5e36b",
  donePillText: "#be905b",
};

export type ShareStamp = {
  label: string;
  /** Wax colour and outline, the same as the medal on the badge page. */
  color: string;
  /** A CSS border-radius such as "58% 42% 55% 45% / 45% 55% 45% 55%". */
  shape: string;
  /** The badge picture; null when the camper does not have this stamp yet. */
  image: CanvasImageSource | null;
};

export type ShareCard = {
  name: string;
  passportNo: string;
  department: string;
  avatar: ImageBitmap;
  /** null when the camper has no house. */
  house: { name: string; color: string; flag: CanvasImageSource } | null;
  stamps: ReadonlyArray<ShareStamp>;
  art: {
    background: CanvasImageSource;
    paper: CanvasImageSource;
    logo: CanvasImageSource;
    doneArt: ImageBitmap;
    doneStar: CanvasImageSource;
  };
};

/**
 * The eight digits shown where Figma has the LG ID. The LG ID is the login
 * name, and the card is made to be posted.
 *
 * Made from the camper's database id, a random UUID, so a camper always gets
 * the same number. Two campers can share one, but it is very unlikely: about
 * 0.02% for 200 campers. Never make it from the LG ID: this code is public, so
 * anyone could work out the LG ID again.
 */
export function getPassportNo(camperId: string): string {
  const lastDigits = parseInt(camperId.slice(-12), 16);
  return String(10_000_000 + (lastDigits % 90_000_000));
}

/** A camper with no name who skips setup gets the LG ID as display name. */
export function getCardName(
  {
    displayName,
    nickname,
    lgId,
  }: Pick<CamperProfile, "displayName" | "nickname" | "lgId">,
  passportNo: string,
): string {
  const name = displayName ?? nickname ?? lgId;
  return name.trim().toLowerCase() === lgId.toLowerCase() ? passportNo : name;
}

/** Booth order, so a stamp keeps its place. The API sends earned ones first. */
export function sortStamps<T extends { number: number }>(
  badges: ReadonlyArray<T>,
): Array<T> {
  return [...badges].sort((a, b) => a.number - b.number);
}

/**
 * The largest size, from `size` down to `minSize`, at which the text fits.
 * If it never fits, the end is cut and replaced with "…".
 */
export function fitText(
  text: string,
  maxWidth: number,
  size: number,
  minSize: number,
  measure: (text: string, size: number) => number,
): { text: string; size: number } {
  for (let s = size; s >= minSize; s -= 0.5)
    if (measure(text, s) <= maxWidth) return { text, size: s };

  // Whole characters: a Thai letter keeps its vowel and tone marks.
  const letters = Array.from(
    new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text),
    ({ segment }) => segment,
  );
  while (letters.length > 0) {
    letters.pop();
    const shorter = `${letters.join("").trimEnd()}…`;
    if (measure(shorter, minSize) <= maxWidth)
      return { text: shorter, size: minSize };
  }
  return { text: "…", size: minSize };
}

/** `font` is the CSS font family. It must be loaded before drawing. */
export function drawShareCard(
  ctx: CanvasRenderingContext2D,
  font: string,
  card: ShareCard,
) {
  ctx.save();
  ctx.scale(CARD_WIDTH / FRAME_WIDTH, CARD_WIDTH / FRAME_WIDTH);
  ctx.imageSmoothingQuality = "high";

  ctx.drawImage(card.art.background, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
  ctx.drawImage(card.art.logo, 306, 8, 72, 44.66);

  // From here on, positions are inside the passport card.
  ctx.translate(24, 60.65);
  clipToPassport(ctx);
  ctx.fillStyle = COLORS.cream;
  ctx.fillRect(0, 0, 354, 629);
  drawFrame(ctx);
  drawIdentity(ctx, font, card);
  drawDetails(ctx, font, card);
  drawStamps(ctx, font, card.stamps);
  if (card.house) drawFlag(ctx, card.house);

  // The paper goes over everything, as in Figma.
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(card.art.paper, -71, -26, 472, 668.5);
  ctx.restore();
}

/** Rounded card with a half circle cut out of the left and right edges. */
function clipToPassport(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.roundRect(0, 0, 354, 629, 16);
  ctx.clip();
  ctx.beginPath();
  ctx.rect(0, 0, 354, 629);
  for (const x of [0, 354]) {
    ctx.moveTo(x + 12, 126);
    ctx.arc(x, 126, 12, 0, Math.PI * 2);
  }
  ctx.clip("evenodd");
}

function drawFrame(ctx: CanvasRenderingContext2D) {
  ctx.lineWidth = 1;
  ctx.strokeStyle = COLORS.orange;
  ctx.beginPath();
  ctx.roundRect(16.5, 12.5, 321, 608, 16);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.strokeStyle = COLORS.peach;
  ctx.setLineDash([8, 8]);
  ctx.lineDashOffset = 4;
  ctx.beginPath();
  ctx.moveTo(33, 124.8);
  ctx.lineTo(321, 124.8);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawIdentity(
  ctx: CanvasRenderingContext2D,
  font: string,
  { avatar, name, passportNo, department }: ShareCard,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(53, 53, 28, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#fff";
  ctx.fillRect(25, 25, 56, 56);
  drawCovering(ctx, avatar, 25, 25, 56, 56);
  ctx.restore();

  const left = 89;
  const right = 262; // The house flag starts at 268.
  drawText(ctx, font, name, left, 43.2, {
    weight: 600,
    size: 18,
    minSize: 12,
    color: COLORS.ink,
    maxWidth: right - left,
  });
  const idWidth = drawText(ctx, font, `@${passportNo}`, left, 66.5, {
    weight: 400,
    size: 12,
    color: COLORS.inkSoft,
  });

  // Department: the chip is as wide as its text, so measure before drawing.
  const chipLeft = left + idWidth + 8;
  const label = { weight: 500, size: 12, minSize: 9, color: COLORS.indigo };
  const star = { ...label, size: 14 };
  const textLeft = chipLeft + 4 + textWidth(ctx, font, "✦", star) + 4;
  const maxWidth = right - 4 - textLeft;
  const labelWidth = textWidth(ctx, font, department, { ...label, maxWidth });
  ctx.fillStyle = COLORS.sky;
  ctx.beginPath();
  ctx.roundRect(chipLeft, 56.7, textLeft + labelWidth + 4 - chipLeft, 19.6, 4);
  ctx.fill();
  drawText(ctx, font, "✦", chipLeft + 4, 66.5, star);
  drawText(ctx, font, department, textLeft, 66.5, { ...label, maxWidth });
}

function drawDetails(
  ctx: CanvasRenderingContext2D,
  font: string,
  { passportNo, house, stamps, art }: ShareCard,
) {
  const earned = stamps.filter((stamp) => stamp.image).length;
  const isDone = stamps.length > 0 && earned === stamps.length;
  const text = `${earned} / ${stamps.length} STAMPS`;
  const style = {
    weight: 500,
    size: 12,
    color: isDone ? COLORS.donePillText : COLORS.peach,
  };

  const width = textWidth(ctx, font, text, style) + 16;
  const left = 329 - width;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, 85, width, 24.8, 12.4);
  ctx.fillStyle = isDone ? COLORS.donePill : COLORS.pill;
  ctx.fill();
  if (isDone) {
    ctx.clip();
    ctx.globalAlpha = 0.2;
    drawCovering(ctx, art.doneArt, left - 15, 85, 110, 24.9);
  }
  ctx.restore();
  drawText(ctx, font, text, left + 8, 97.4, style);
  if (isDone) {
    ctx.save();
    ctx.translate(left + 99.9, 87.5);
    ctx.rotate((-14 * Math.PI) / 180);
    ctx.drawImage(art.doneStar, -7.3, -7.6, 14.65, 15.14);
    ctx.restore();
  }

  const details = `PASSPORT NO. ${passportNo}${house ? `   สังกัด: ${house.name}` : ""}`;
  drawText(ctx, font, details, 25, 97.4, {
    weight: 400,
    size: 11,
    minSize: 8,
    color: COLORS.inkSoft,
    maxWidth: left - 4 - 25,
  });
}

/** Mixes two #rrggbb colours like CSS color-mix(in srgb, a w%, b). */
function mixColor(a: string, b: string, weight: number): string {
  const channel = (hex: string, i: number) =>
    parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const parts = [0, 1, 2].map((i) =>
    Math.round(channel(a, i) * weight + channel(b, i) * (1 - weight)),
  );
  return `rgb(${parts.join(", ")})`;
}

/** A CSS border-radius in percent, as roundRect corner radii for a w x h box. */
function waxRadii(shape: string, w: number, h: number): Array<DOMPointInit> {
  const [across, down = across] = shape.split("/").map((part) =>
    part
      .trim()
      .split(/\s+/)
      .map((v) => parseFloat(v) / 100),
  );
  return [0, 1, 2, 3].map((i) => ({ x: across[i] * w, y: down[i] * h }));
}

/**
 * An earned stamp drawn like its medal on the badge page: the art on a white
 * face, pressed into a blob of wax in the department's colour.
 */
function drawMedal(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  color: string,
  shape: string,
  x: number,
  y: number,
) {
  const face = 19;
  const wax = face * 1.3;
  const ink = "#0b1438";

  // The wax blob, lit from the top left.
  ctx.save();
  ctx.shadowColor = "rgba(3, 6, 30, 0.35)";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2.5;
  const light = ctx.createRadialGradient(
    x - wax + wax * 2 * 0.32,
    y - wax + wax * 2 * 0.24,
    0,
    x - wax + wax * 2 * 0.32,
    y - wax + wax * 2 * 0.24,
    wax * 2,
  );
  light.addColorStop(0, mixColor(color, "#ffffff", 0.55));
  light.addColorStop(0.42, color);
  light.addColorStop(1, mixColor(color, ink, 0.7));
  ctx.beginPath();
  ctx.roundRect(
    x - wax,
    y - wax,
    wax * 2,
    wax * 2,
    waxRadii(shape, wax * 2, wax * 2),
  );
  ctx.fillStyle = light;
  ctx.fill();
  ctx.restore();

  // The sunken ring where the stamp pressed in.
  ctx.beginPath();
  ctx.arc(x, y, face * 1.12, 0, Math.PI * 2);
  ctx.fillStyle = mixColor(color, ink, 0.85);
  ctx.fill();

  // The white face with the art.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, face, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  const art = face * 2 * 0.86;
  ctx.filter = "saturate(1.2) contrast(1.12)";
  ctx.drawImage(image, x - art / 2, y - art / 2, art, art);
  ctx.filter = "none";
  const sheen = ctx.createRadialGradient(
    x - face + face * 2 * 0.3,
    y - face + face * 2 * 0.22,
    0,
    x - face + face * 2 * 0.3,
    y - face + face * 2 * 0.22,
    face * 2 * 0.28,
  );
  sheen.addColorStop(0, "rgba(255, 255, 255, 0.5)");
  sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(x - face, y - face, face * 2, face * 2);
  ctx.restore();
}

function drawStamps(
  ctx: CanvasRenderingContext2D,
  font: string,
  stamps: ReadonlyArray<ShareStamp>,
) {
  stamps.forEach(({ label, image, color, shape }, index) => {
    const x = 78.33 + (index % 3) * 98.67;
    const top = 141.8 + Math.floor(index / 3) * 79;
    const y = top + 24;

    if (image) {
      drawMedal(ctx, image, color, shape, x, y);
    } else {
      // 16 dashes around the circle, as in Figma.
      ctx.save();
      ctx.beginPath();
      const step = (2 * Math.PI * 24.6) / 16;
      ctx.arc(x, y, 24.6, 0, Math.PI * 2);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = COLORS.sky;
      ctx.setLineDash([step / 2, step / 2]);
      ctx.lineDashOffset = step / 4;
      ctx.stroke();
      ctx.restore();
    }

    drawText(ctx, font, label, x, top + 61.6, {
      weight: 400,
      size: 12,
      minSize: 8,
      color: image ? COLORS.stampLabel : COLORS.sky,
      maxWidth: 94,
      align: "center",
    });
  });
}

function drawFlag(
  ctx: CanvasRenderingContext2D,
  { color, flag }: NonNullable<ShareCard["house"]>,
) {
  ctx.drawImage(flag, 268.43, 0.14, 41.18, 75.86);
  ctx.lineWidth = 0.43;
  ctx.strokeStyle = color;
  ctx.strokeRect(268.64, 0.35, 40.75, 75.43);
}

/** Like CSS object-fit: cover. */
function drawCovering(
  ctx: CanvasRenderingContext2D,
  image: ImageBitmap,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const scale = Math.max(width / image.width, height / image.height);
  const sw = width / scale;
  const sh = height / scale;
  const sx = (image.width - sw) / 2;
  const sy = (image.height - sh) / 2;
  ctx.drawImage(image, sx, sy, sw, sh, x, y, width, height);
}

type TextStyle = {
  weight: number;
  size: number;
  color: string;
  /** Shrink to `minSize`, then cut the text, to stay inside this width. */
  maxWidth?: number;
  minSize?: number;
  align?: CanvasTextAlign;
};

/** Sets the font and returns the text to draw, shrunk or cut if needed. */
function prepareText(
  ctx: CanvasRenderingContext2D,
  font: string,
  text: string,
  { weight, size, maxWidth = Infinity, minSize = size }: TextStyle,
): string {
  const setSize = (px: number) => (ctx.font = `${weight} ${px}px ${font}`);
  const fitted = fitText(text, maxWidth, size, minSize, (value, px) => {
    setSize(px);
    return ctx.measureText(value).width;
  });
  setSize(fitted.size);
  return fitted.text;
}

function textWidth(
  ctx: CanvasRenderingContext2D,
  font: string,
  text: string,
  style: TextStyle,
): number {
  return ctx.measureText(prepareText(ctx, font, text, style)).width;
}

/** Draws one line centred on `centerY`, as CSS does. Returns its width. */
function drawText(
  ctx: CanvasRenderingContext2D,
  font: string,
  text: string,
  x: number,
  centerY: number,
  style: TextStyle,
): number {
  const line = prepareText(ctx, font, text, style);
  const box = ctx.measureText(line);
  ctx.fillStyle = style.color;
  ctx.textAlign = style.align ?? "left";
  ctx.fillText(
    line,
    x,
    centerY + (box.fontBoundingBoxAscent - box.fontBoundingBoxDescent) / 2,
  );
  return box.width;
}
