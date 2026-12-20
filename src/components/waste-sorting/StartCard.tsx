import { Info } from "lucide-react";
import Link from "next/link";
import { PLAYS_PER_DAY } from "@/config/waste-sorting";
import { cn } from "@/lib/cn";
import { GameButton, gameButtonClassName } from "./GameButton";
import { GameCard } from "./GameCard";

export type StartCardProps = {
  plays: {
    left: number;
    isClosed: boolean;
    isPending: boolean;
    isError: boolean;
    refetch: () => void;
  };
  canStart: boolean;
  hasStartFailed: boolean;
  isHidden: boolean;
  onStart: () => void;
  onOpenInstructions: () => void;
};

const MAIN_BUTTON_STYLE =
  "mt-19 h-49 min-w-174 px-22 text-[length:--spacing(22)]";
const SMALL_BUTTON_STYLE = "h-33 w-117 text-[length:--spacing(14)]";

/** Figma "start 3/3" (658:4834). */
export function StartCard({
  plays,
  canStart,
  hasStartFailed,
  isHidden,
  onStart,
  onOpenInstructions,
}: StartCardProps) {
  return (
    // Not `invisible`: a button that cannot be focused loses the focus.
    <GameCard
      className={cn(
        "mb-60 translate-x-5",
        isHidden && "pointer-events-none opacity-0",
      )}
    >
      <h1 className="mt-108 pr-10 text-center text-[length:--spacing(28)] leading-[1.5]">
        เพราะความจริงน่ะ
        <br />
        มีเพียงถังเดียวเท่านั้น!
      </h1>

      {plays.isError ? (
        <GameButton
          color="pink"
          className={MAIN_BUTTON_STYLE}
          onClick={() => plays.refetch()}
        >
          ลองอีกครั้ง
        </GameButton>
      ) : (
        <GameButton
          color="pink"
          className={MAIN_BUTTON_STYLE}
          disabled={!canStart}
          onClick={onStart}
        >
          {plays.isPending
            ? "กำลังโหลด…"
            : `เริ่มเกม (${plays.left}/${PLAYS_PER_DAY})`}
        </GameButton>
      )}

      <div className="mt-29 flex gap-10">
        <Link
          href="/"
          className={gameButtonClassName("purple", SMALL_BUTTON_STYLE)}
        >
          กลับหน้าหลัก
        </Link>
        <GameButton
          color="beige"
          className={`${SMALL_BUTTON_STYLE} gap-4`}
          onClick={onOpenInstructions}
        >
          <Info aria-hidden className="size-14" strokeWidth={2.5} />
          วิธีเล่น
        </GameButton>
      </div>

      <p
        role="status"
        className="mt-12 text-center text-[length:--spacing(13)] leading-normal whitespace-pre-line text-[#914fac]"
      >
        {getMessage(plays, hasStartFailed)}
      </p>
    </GameCard>
  );
}

function getMessage(
  { left, isClosed, isPending, isError }: StartCardProps["plays"],
  hasStartFailed: boolean,
): string | null {
  if (isPending) return null;
  if (isError) return "โหลดข้อมูลไม่สำเร็จ";
  if (isClosed) return "เกมปิดแล้ว\nขอบคุณที่มาเล่นด้วยกันนะ";
  if (left === 0) return "วันนี้เล่นครบแล้ว\nพรุ่งนี้มาเล่นใหม่ได้นะ";
  if (hasStartFailed) return "เริ่มเกมไม่สำเร็จ\nลองอีกครั้ง";
  return null;
}
