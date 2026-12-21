import Image from "next/image";
import { BoardBackground } from "@/components/messages/BoardBackground";

/**
 * Background of the Figma "Game" screen (868:920). It is the board background
 * with the art placed higher, plus a layer of small dots.
 */
export function GamePageArtwork() {
  return (
    <>
      <BoardBackground artClassName="top-[89px]" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 mx-auto w-full overflow-hidden md:max-w-[480px]"
      >
        <div className="absolute top-14 left-[-21.6%] aspect-[476/638] w-[118.4%]">
          <Image
            src="/images/games/game-layer-ig-18.webp"
            alt=""
            fill
            sizes="(min-width: 768px) 568px, 118vw"
            className="object-cover"
          />
        </div>
      </div>
    </>
  );
}

/** The sheep and its speech bubble, right under the last game card. */
export function GamePageMascot() {
  return (
    <div aria-hidden className="pointer-events-none relative h-[255px] w-full">
      {/* The sheep is cut off at the edge of the phone, as in Figma. Wider
          screens have no edge there, so that side fades out. */}
      <Image
        src="/images/games/game-mascot-img.webp"
        alt=""
        width={952}
        height={1252}
        sizes="(min-width: 768px) 292px, 61vw"
        className="absolute top-[-58px] left-[-1.74%] h-auto w-[60.9%] md:mask-l-from-85%"
      />
      <div className="absolute top-[41px] left-[51.5%] h-[71px] w-[149px]">
        <Image
          src="/images/games/game-bubble.svg"
          alt=""
          width={169}
          height={91}
          className="absolute top-[-9px] left-[-10px] max-w-none"
        />
        <p className="text-body-lg absolute top-[10px] left-5 w-[145px] font-medium text-black">
          เล่นเกมรายวันเพื่อ
          <br />
          สะสมคะแนนบ้าน!!!
        </p>
      </div>
    </div>
  );
}
