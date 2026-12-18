import Image from "next/image";
import { cn } from "@/lib/cn";
import { DECORATIONS, type Decoration } from "@/types/message";
import { DECORATION_ART } from "./tree-layout";

type DecorationOption = {
  name: string;
  /** Image size and place in the card, px measured in Figma (707:3353). */
  size: number;
  left: number;
  top: number;
};

const DECORATION_OPTIONS: Record<Decoration, DecorationOption> = {
  sock: { name: "ถุงเท้า", size: 85, left: 10, top: 0 },
  candy: { name: "แคนดี้", size: 85, left: 12, top: 2 },
  letter: { name: "จดหมาย", size: 85, left: 12, top: 5 },
  bell: { name: "กระดิ่ง", size: 115, left: -7, top: -10 },
  snowman: { name: "ตุ๊กตาหิมะ", size: 71, left: 16, top: 10 },
  cookie: { name: "คุ้กกี้", size: 86, left: 11, top: 0 },
};

/** Thai name of a decoration, as shown under it in the picker. */
export function decorationName(decoration: Decoration): string {
  return DECORATION_OPTIONS[decoration].name;
}

export type DecorationPickerProps = {
  value: Decoration | null;
  onChange: (decoration: Decoration) => void;
};

// Figma decoration grid (UI page, 707:3353). Selected card: 707:2252.
export function DecorationPicker({ value, onChange }: DecorationPickerProps) {
  return (
    <fieldset className="mx-auto w-fit">
      <legend className="sr-only">เลือกของตกแต่ง</legend>
      <div className="grid grid-cols-2 gap-x-[41px] gap-y-2.5">
        {DECORATIONS.map((decoration) => (
          // Radio buttons: arrow keys and screen readers work without more code.
          <label
            key={decoration}
            className="has-focus-visible:outline-neon-cyan relative cursor-pointer rounded-[25px] has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
          >
            <input
              type="radio"
              name="decoration"
              value={decoration}
              checked={decoration === value}
              onChange={() => onChange(decoration)}
              className="sr-only"
            />
            <DecorationCard
              decoration={decoration}
              isSelected={decoration === value}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type DecorationCardProps = { decoration: Decoration; isSelected?: boolean };

export function DecorationCard({
  decoration,
  isSelected = false,
}: DecorationCardProps) {
  const { name, size, left, top } = DECORATION_OPTIONS[decoration];

  return (
    <span className="bg-plain-sky relative block h-[107px] w-[108px] overflow-hidden rounded-[25px]">
      <Image
        src={DECORATION_ART[decoration].src}
        alt=""
        width={size}
        height={size}
        loading="eager"
        className="absolute max-w-none"
        style={{ left, top }}
      />
      <span className="text-caption text-background-700 absolute inset-x-0 top-[81px] text-center font-semibold">
        {name}
      </span>
      {/* Drawn on top, so selecting does not move the image. */}
      <span
        className={cn(
          "absolute inset-0 rounded-[25px]",
          isSelected && "border-neon-navy border-5",
        )}
      />
    </span>
  );
}
