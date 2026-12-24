import type { ReactNode } from "react";
import Image from "next/image";
import { cn } from "@/lib/cn";

/** Where the flag is inside its picture file, in pixels of the file. */
interface FlagArea {
  file: readonly [width: number, height: number];
  x: number;
  y: number;
  width: number;
  height: number;
}

const SQUARE_FILE = [320, 320] as const;
const TALL_FILE = [320, 589] as const;

// Square files have empty sides around the flag. The areas of houses 1 and 7
// also leave out the white cloth around the drawing.
const FLAG_AREAS: Record<string, FlagArea> = {
  "house-1": { file: SQUARE_FILE, x: 77, y: 43, width: 166, height: 272 },
  "house-2": { file: TALL_FILE, x: 0, y: 0, width: 320, height: 589 },
  "house-3": { file: SQUARE_FILE, x: 77, y: 7, width: 166, height: 307 },
  "house-4": { file: TALL_FILE, x: 0, y: 0, width: 320, height: 589 },
  "house-5": { file: SQUARE_FILE, x: 77, y: 7, width: 166, height: 307 },
  "house-6": { file: SQUARE_FILE, x: 67, y: 7, width: 185, height: 307 },
  "house-7": { file: TALL_FILE, x: 25, y: 24, width: 274, height: 505 },
  "house-8": { file: SQUARE_FILE, x: 77, y: 7, width: 166, height: 307 },
};

export interface HouseFlagProps {
  /** "house-1".."house-8", see `toHousePictureKey`. */
  pictureKey: string;
  /** Width in px; the height follows the flag of the house. */
  width: number;
  className?: string;
}

function flagHeight(area: FlagArea, width: number) {
  return Math.round((width * area.height) / area.width);
}

/** The picture moved and scaled so that the flag starts at the top left. */
function FlagImage({
  pictureKey,
  area,
  width,
  offset = 0,
}: {
  pictureKey: string;
  area: FlagArea;
  width: number;
  /** How far down the flag to start, in px. */
  offset?: number;
}) {
  const scale = width / area.width;
  const [fileWidth, fileHeight] = area.file;
  return (
    <Image
      src={`/images/houses/${pictureKey}.png`}
      alt=""
      width={fileWidth}
      height={fileHeight}
      className="absolute max-w-none"
      style={{
        width: fileWidth * scale,
        height: fileHeight * scale,
        left: -area.x * scale,
        top: -area.y * scale - offset,
      }}
    />
  );
}

/** The whole flag of a house, flat, e.g. as the picture of a stamp. */
export function HouseFlag({ pictureKey, width, className }: HouseFlagProps) {
  const area = FLAG_AREAS[pictureKey];
  if (!area) return null;
  return (
    <span
      className={cn("relative block overflow-hidden", className)}
      style={{ width, height: flagHeight(area, width) }}
    >
      <FlagImage pictureKey={pictureKey} area={area} width={width} />
    </span>
  );
}

const STRIPS = 9;

/**
 * The flag as cloth that hangs from a rod and waves. It is cut into strips,
 * each one hanging from the strip above: every strip turns a little later, so
 * the wave runs down the cloth.
 */
export function WavingHouseFlag({
  pictureKey,
  width,
  className,
}: HouseFlagProps) {
  const area = FLAG_AREAS[pictureKey];
  if (!area) return null;
  const stripHeight = flagHeight(area, width) / STRIPS;

  let cloth: ReactNode = null;
  for (let index = STRIPS - 1; index >= 0; index--) {
    cloth = (
      <span
        className="wi-cloth absolute left-0 block"
        style={{
          top: index === 0 ? 0 : stripHeight,
          width,
          height: stripHeight,
          animationDelay: `${index * 0.22 - 4}s`,
        }}
      >
        {/* A little taller than the strip, so no gap shows between two. */}
        <span
          className="wi-cloth-folds absolute inset-x-0 top-0 block overflow-hidden"
          style={{ height: stripHeight + (index === STRIPS - 1 ? 0 : 1) }}
        >
          <FlagImage
            pictureKey={pictureKey}
            area={area}
            width={width}
            offset={index * stripHeight}
          />
        </span>
        {cloth}
      </span>
    );
  }

  return (
    <span
      className={cn("relative block", className)}
      style={{ width, height: flagHeight(area, width) }}
    >
      {cloth}
    </span>
  );
}
