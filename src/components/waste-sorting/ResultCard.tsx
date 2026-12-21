import Link from "next/link";
import { useEffect, useState } from "react";
import { PLAYS_PER_DAY } from "@/config/waste-sorting";
import { GameButton, gameButtonClassName } from "./GameButton";
import { GameCard } from "./GameCard";
import {
  getResultMessage,
  type ResultMessageInput,
  type SaveStatus,
} from "./result-save";

export type ResultCardProps = {
  score: number;
  save: { status: SaveStatus; hasConflict: boolean; retry: () => void };
  plays: ResultMessageInput["plays"] & { refetch: () => void };
  canContinue: boolean;
  onContinue: () => void;
};

const BUTTON_STYLE = "h-40 w-139 text-[length:--spacing(16)]";

/**
 * The card appears right under the finger of somebody who is still sorting.
 * Without a short pause, that touch could start the next play or leave the
 * page.
 */
const BUTTONS_PAUSE_MS = 600;

/** Figma "score 2/3" and "score 0/3" (1188:1258, 658:4609). */
export function ResultCard({
  score,
  save,
  plays,
  canContinue,
  onContinue,
}: ResultCardProps) {
  const [isPaused, setIsPaused] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsPaused(false), BUTTONS_PAUSE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <GameCard picture="card-result" className="mb-52">
      <div role="status" className="mt-111 text-center leading-[1.5]">
        <h2 className="text-[length:--spacing(40)]">สรุปคะแนน</h2>
        <p className="mt-33 text-[length:--spacing(42)]">{score}</p>
      </div>

      <p
        role="status"
        className="mt-39 h-20 text-[length:--spacing(13)] leading-[--spacing(20)] text-[#914fac]"
      >
        {getResultMessage({
          saveStatus: save.status,
          hasConflict: save.hasConflict,
          plays,
        })}
      </p>

      <div className="mt-3 flex gap-17" inert={isPaused}>
        <Link
          href="/"
          className={gameButtonClassName(
            "purple",
            `${BUTTON_STYLE} from-[#f3d2fe]`,
          )}
        >
          กลับหน้าแรก
        </Link>
        {save.status === "failed" || plays.isError ? (
          <GameButton
            color="pink"
            className={BUTTON_STYLE}
            onClick={save.status === "failed" ? save.retry : plays.refetch}
          >
            ลองอีกครั้ง
          </GameButton>
        ) : (
          <GameButton
            color="pink"
            className={BUTTON_STYLE}
            disabled={!canContinue}
            onClick={onContinue}
          >
            {plays.isPending
              ? "กำลังโหลด…"
              : `เล่นต่อ (${plays.left}/${PLAYS_PER_DAY})`}
          </GameButton>
        )}
      </div>
    </GameCard>
  );
}
