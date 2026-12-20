import Image from "next/image";

const gameAssetSize = { width: 1433, height: 1921 };

export function GamePageArtwork() {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
      >
        <div className="absolute top-[113px] left-0 h-[669px] w-full overflow-hidden">
          <Image
            src="/images/games/game-background.webp"
            alt=""
            width={1080}
            height={1350}
            loading="eager"
            sizes="402px"
            className="absolute top-0 left-[-16.5%] h-full w-[133.13%] max-w-none object-cover"
          />
        </div>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0"
      >
        <div className="absolute top-[55px] left-1/2 h-[819px] w-[402px] -translate-x-1/2">
          <Image
            src="/images/games/game-scenery-composite.webp"
            alt=""
            fill
            loading="eager"
            sizes="402px"
          />
        </div>
        <div className="absolute top-[626px] left-[-5px] h-[156px] w-[409px] overflow-hidden">
          <Image
            src="/images/games/game-layer-ig-24.webp"
            alt=""
            {...gameAssetSize}
            loading="eager"
            sizes="409px"
            className="absolute top-[-251.37%] left-0 h-[351.46%] w-full max-w-none"
          />
        </div>
        <Image
          src="/images/games/game-layer-ig-18.webp"
          alt=""
          {...gameAssetSize}
          loading="eager"
          sizes="476px"
          className="absolute top-[117px] left-[-87px] h-[638px] w-[476px] object-cover"
        />
        <Image
          src="/images/games/game-mascot-img.webp"
          alt=""
          {...gameAssetSize}
          sizes="245px"
          className="absolute top-[414px] left-[-7px] h-auto w-[245px] overflow-hidden"
        />
      </div>
    </>
  );
}

export function GamePageSpeechBubble() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-1/2 z-20 h-[874px] w-[402px] -translate-x-1/2"
    >
      <div className="absolute top-[513px] right-[4px] h-[71px] w-[200px] max-w-[calc(100%-16px)]">
        <Image
          src="/images/games/game-bubble.svg"
          alt=""
          width={169}
          height={91}
          sizes="169px"
          className="absolute -top-[10px] -left-[10px] h-[91px] w-[169px]"
        />
        <p className="text-body-lg absolute top-[8px] left-[20px] w-[145px] font-medium text-black">
          เล่นเกมรายวันเพื่อ
          <br />
          สะสมคะแนนบ้าน!!!
        </p>
      </div>
    </div>
  );
}
