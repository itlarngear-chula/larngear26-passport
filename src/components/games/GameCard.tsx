import { Mitr } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import type { GameAvailability } from "@/mocks/games/game-status";
import type { GameListItem } from "./game-list";

// The Figma font of the card titles. Declared here, so that only pages with
// these cards load it.
const mitr = Mitr({
  subsets: ["latin", "thai"],
  weight: "400",
  display: "swap",
});

interface GameCardProps {
  game: GameListItem;
  availability: GameAvailability;
}

function WordleDecoration() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20"
    >
      <div className="absolute top-[-44px] right-[-4px] h-[217px] w-[164px]">
        <Image
          src="/images/games/wordle-card-img.webp"
          alt=""
          width={776}
          height={1025}
          sizes="164px"
          className="h-full w-auto object-contain"
        />
      </div>
    </div>
  );
}

function CardAction({
  game,
  availability,
}: Pick<GameCardProps, "game" | "availability">) {
  const closed = availability === "closed";
  const disabled = closed || !game.ready;
  const label = closed ? "ปิดเกมแล้ว" : game.ready ? "เล่นเลย!" : "เร็ว ๆ นี้";
  const className = `text-button-lg font-medium absolute left-[23px] top-[107px] flex h-[35px] w-[119px] items-center justify-center rounded-[20px] text-center text-plain-cream transition ${
    disabled
      ? "cursor-not-allowed bg-base-muted"
      : "bg-plain-lavender hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-background-400"
  }`;

  if (disabled) {
    return (
      <button type="button" disabled className={className}>
        {label}
      </button>
    );
  }

  return (
    <Link
      href={game.href}
      className={className}
      aria-label={`${label} — ${game.title}`}
    >
      {label}
    </Link>
  );
}

export function GameCard({ game, availability }: GameCardProps) {
  const cardBackground =
    game.artwork === "waste"
      ? "/images/games/waste-card-bg.webp"
      : "/images/games/wordle-card-bg.webp";
  const isDisabled = availability === "closed" || !game.ready;

  return (
    <article
      aria-label={game.title}
      className={`relative mx-auto h-[155px] w-[calc(100%-48px)] max-w-[332px] overflow-hidden rounded-[20px] bg-white shadow-[0_4px_4px_#00000040] ${isDisabled ? "opacity-70" : ""}`}
    >
      <div
        className="absolute inset-0 overflow-hidden rounded-[20px]"
        aria-hidden="true"
      >
        <div
          className={`absolute max-w-none ${
            game.artwork === "waste"
              ? "top-[-8.04%] -left-[0.1%] h-[386.41%] w-[144.32%]"
              : "top-[-85.08%] left-[0.07%] h-[361.41%] w-[134.99%]"
          }`}
        >
          <Image
            src={cardBackground}
            alt=""
            fill
            sizes="(min-width: 402px) 332px, calc(100vw - 48px)"
          />
        </div>
      </div>

      {/* 20px in Figma; smaller on narrow phones, so each line stays one line. */}
      <h2
        className={`${mitr.className} absolute top-[9px] left-[26px] z-30 h-[69px] w-[280px] max-w-[calc(100%-40px)] text-[clamp(1rem,5.5vw,1.25rem)] leading-[1.55] whitespace-pre-line text-[#80329f]`}
      >
        {game.title}
      </h2>

      {game.artwork === "waste" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[60px] right-[5px] z-10 flex h-[95px] w-[154px] items-end"
        >
          <Image
            src="/images/games/waste-bins-img.webp"
            alt=""
            width={616}
            height={380}
            sizes="154px"
            className="h-full w-full object-contain"
          />
        </div>
      )}

      {game.artwork === "wordle" && <WordleDecoration />}

      <div className="relative z-30">
        <CardAction game={game} availability={availability} />
      </div>
    </article>
  );
}
