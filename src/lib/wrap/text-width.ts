/**
 * Text widths for canvas drawing, measured by the page and not the canvas.
 *
 * On iPhone the canvas does not centre or right-align Thai text: it starts the
 * text at the anchor as if its width were 0. Page layout measures the same text
 * correctly, so the cards measure here and always draw from the left edge.
 */

const widths = new Map<string, number>();
let ruler: HTMLSpanElement | null = null;

/** Forget old widths, e.g. those measured before a font finished loading. */
export function resetTextWidths() {
  widths.clear();
}

/** Width of `value` in px for a CSS `font` shorthand. Browser only. */
export function textWidth(value: string, font: string): number {
  const key = `${font}|${value}`;
  const known = widths.get(key);
  if (known !== undefined) return known;
  if (!ruler) {
    ruler = document.createElement("span");
    ruler.setAttribute("aria-hidden", "true");
  }
  if (!ruler.isConnected) document.body.appendChild(ruler);
  ruler.style.cssText =
    "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;" +
    "white-space:pre;letter-spacing:normal;word-spacing:normal;" +
    "text-transform:none;-webkit-text-size-adjust:none;text-size-adjust:none";
  ruler.style.font = font;
  ruler.textContent = value;
  const { width } = ruler.getBoundingClientRect();
  widths.set(key, width);
  return width;
}

/** Left edge of text of `width` px aligned to `x`. */
export function alignedLeft(
  x: number,
  width: number,
  align: "left" | "center" | "right",
): number {
  if (align === "center") return x - width / 2;
  if (align === "right") return x - width;
  return x;
}
