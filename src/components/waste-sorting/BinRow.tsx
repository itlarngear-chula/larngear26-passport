import Image from "next/image";
import { WASTE_BINS, type WasteBin } from "@/config/waste-sorting";

// The pictures have different empty space around the bin, so each one has its
// own size and place in Figma.
const BIN_STYLES: Record<WasteBin, string> = {
  general: "bottom-41 -left-11 h-203 w-154",
  recycle: "bottom-33 left-131 h-210 w-144",
  organic: "bottom-31 left-261 h-230 w-162",
};

/** The three bins at the bottom of the game. */
export function BinRow() {
  return (
    <div className="absolute inset-x-0 bottom-0">
      {WASTE_BINS.map(({ id, label }) => (
        <Image
          key={id}
          src={`/images/waste-sorting/bin-${id}.webp`}
          alt={label}
          width={162}
          height={230}
          priority
          draggable={false}
          className={`absolute max-w-none ${BIN_STYLES[id]}`}
        />
      ))}
    </div>
  );
}
