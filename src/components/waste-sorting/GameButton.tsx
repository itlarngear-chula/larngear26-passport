import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type GameButtonColor = "pink" | "purple" | "beige";

export type GameButtonProps = {
  color: GameButtonColor;
} & ButtonHTMLAttributes<HTMLButtonElement>;

const COLOR_STYLES: Record<GameButtonColor, string> = {
  pink: "from-[#ffa9e0] to-[#f660bf] text-white",
  purple: "from-[#e6d5f9] to-[#e2a0f8] text-[#7f26ba]",
  beige: "from-[#f2e7d4] to-[#bdb3a0] text-[#766f6f]",
};

/** Button classes without the <button>, for links. Size comes from className. */
export function gameButtonClassName(
  color: GameButtonColor,
  className?: string,
) {
  return cn(
    "focus-visible:outline-neon-navy flex items-center justify-center rounded-full bg-linear-to-b font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 hover:opacity-80 active:scale-[0.98]",
    // Figma 658:4634, the button when no plays are left.
    "disabled:pointer-events-none disabled:from-[#d4d0d4] disabled:to-[#c3bec3] disabled:text-white",
    COLOR_STYLES[color],
    className,
  );
}

export function GameButton({
  color,
  type = "button",
  className,
  ...props
}: GameButtonProps) {
  return (
    <button
      type={type}
      className={gameButtonClassName(color, className)}
      {...props}
    />
  );
}
