import Image from "next/image";
import Link from "next/link";
import { DEFAULT_AVATAR_URL } from "@/lib/camper/avatar-keys";
import { cn } from "@/lib/cn";

export type GameHudProps = {
  score: number;
  secondsLeft: number;
  nickname: string | null;
  isPlaying: boolean;
  avatarUrl: string;
};

const PILL_STYLE =
  "absolute top-17 flex h-40 items-center rounded-full border-2 border-[#e1c3fd] bg-[#c5e9f9] text-[length:--spacing(16)] text-[#7f26ba]";

/** The top of the game: way back, camper, score and time left. */
export function GameHud({
  score,
  secondsLeft,
  nickname,
  isPlaying,
  avatarUrl,
}: GameHudProps) {
  return (
    <div className="absolute inset-x-0 top-0 text-[#8f5153]">
      <Image
        src="/images/waste-sorting/board-score.webp"
        alt=""
        width={218}
        height={119}
        priority
        className="absolute top-75 left-4 h-119 w-218"
      />
      <Image
        src="/images/waste-sorting/board-time.webp"
        alt=""
        width={112}
        height={143}
        priority
        className="absolute top-50 right-3 h-143 w-112"
      />

      <Link
        href="/games"
        // One tap by accident would leave the round and waste the play.
        inert={isPlaying}
        className={cn(
          PILL_STYLE,
          "focus-visible:outline-neon-cyan left-21 px-24 focus-visible:outline-2 focus-visible:outline-offset-2",
          isPlaying && "opacity-50",
        )}
      >
        ← เกมส์
      </Link>
      <p className={`${PILL_STYLE} right-15 gap-6 pr-3 pl-17`}>
        <span className="max-w-120 truncate">{nickname}</span>
        {/* eslint-disable-next-line @next/next/no-img-element -- may be a Supabase URL */}
        <img
          src={avatarUrl}
          alt=""
          onError={({ currentTarget }) => {
            if (!currentTarget.src.endsWith(DEFAULT_AVATAR_URL))
              currentTarget.src = DEFAULT_AVATAR_URL;
          }}
          className="size-33 rounded-full bg-white object-cover"
        />
      </p>

      <p className="absolute top-109 left-47 text-[length:--spacing(20)] leading-[--spacing(24)]">
        SCORE
        <span className="block text-[length:--spacing(27)] leading-[--spacing(34)]">
          {String(score).padStart(6, "0")}
        </span>
      </p>
      <p className="absolute top-109 right-34 text-right text-[length:--spacing(20)] leading-[--spacing(24)]">
        TIME
        <span className="block text-[length:--spacing(27)] leading-[--spacing(34)]">
          {secondsLeft}
        </span>
      </p>
    </div>
  );
}
