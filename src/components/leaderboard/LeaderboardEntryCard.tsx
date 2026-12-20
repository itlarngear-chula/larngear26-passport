import { ChevronRight, Trophy } from "lucide-react";
import Link from "next/link";

/** Home entry point for `/leaderboard` (IT-238). */
export function LeaderboardEntryCard() {
  return (
    <Link
      href="/leaderboard"
      className="border-plain-lavender bg-background-800/85 text-plain-cream focus-visible:outline-neon-cyan flex items-center gap-4 rounded-2xl border-2 px-5 py-4 focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <Trophy aria-hidden className="text-neon-yellow size-8 shrink-0" />
      <span className="min-w-0 flex-1 text-left">
        <span className="text-th-h3 block">อันดับ Gear ของทุกบ้าน</span>
        <span className="text-body-sm text-plain-lavender block">
          ดูว่าบ้านไหนนำอยู่ตอนนี้
        </span>
      </span>
      <ChevronRight aria-hidden className="size-6 shrink-0" />
    </Link>
  );
}
