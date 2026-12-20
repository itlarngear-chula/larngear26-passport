import { Alex_Brush, Bodoni_Moda, Kanit, Sriracha } from "next/font/google";

// Typefaces of the "Larngear Wrap 26" story design. They are scoped to the
// Wrap canvas (see WrapCanvas) so the rest of the app keeps its own fonts.

const kanit = Kanit({
  subsets: ["latin", "thai"],
  weight: ["200", "300", "400", "500", "600"],
  variable: "--font-wrap-kanit",
  display: "swap",
});

const bodoniModa = Bodoni_Moda({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  variable: "--font-wrap-bodoni",
  display: "swap",
});

const alexBrush = Alex_Brush({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-wrap-alex-brush",
  display: "swap",
});

const sriracha = Sriracha({
  subsets: ["latin", "thai"],
  weight: "400",
  variable: "--font-wrap-sriracha",
  display: "swap",
});

export const WRAP_FONT_VARIABLES = [
  kanit.variable,
  bodoniModa.variable,
  alexBrush.variable,
  sriracha.variable,
].join(" ");

export const WRAP_FONT = {
  kanit: "var(--font-wrap-kanit), sans-serif",
  bodoni: "var(--font-wrap-bodoni), serif",
  alexBrush: "var(--font-wrap-alex-brush), cursive",
  sriracha: "var(--font-wrap-sriracha), cursive",
} as const;
