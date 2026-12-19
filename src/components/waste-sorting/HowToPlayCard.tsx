"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { useDialogFocusTrap } from "@/components/auth/useDialogFocusTrap";
import { ROUND_SECONDS, WASTE_BINS, WASTE_ITEMS } from "@/config/waste-sorting";
import { GameButton } from "./GameButton";
import { GameCard } from "./GameCard";

export type HowToPlayCardProps = {
  onClose: () => void;
};

/** Figma "How to play" (658:4751). */
export function HowToPlayCard({ onClose }: HowToPlayCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  useDialogFocusTrap(cardRef, true);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <GameCard
        picture="card-tall"
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="how-to-play-title"
        tabIndex={-1}
        className="outline-none"
      >
        <h2
          id="how-to-play-title"
          className="mt-79 text-[length:--spacing(32)] leading-[1.5]"
        >
          เล่นยังไง
        </h2>
        <p className="ml-20 w-270 text-[length:--spacing(15)] leading-[1.6] whitespace-nowrap text-[#914fac]">
          จะมีขยะหลายชนิดตกลงมาจากด้านบน
          <br />
          และมีถังขยะรองรับด้านล่าง ให้น้องลากขยะ
          <br />
          ลงมาในถังขยะที่ถูกต้อง มีเวลา {ROUND_SECONDS} วินาที
          <br />
          ลุยยยยยยย!
        </p>

        <h3 className="text-[length:--spacing(21)] leading-[1.5]">ประเภทขยะ</h3>
        {WASTE_BINS.map((bin) => (
          <div key={bin.id} className="flex h-74 w-310 items-center">
            <Image
              src={`/images/waste-sorting/bin-${bin.id}.webp`}
              alt={bin.label}
              // The same size as in BinRow, so the picture is already loaded.
              width={162}
              height={230}
              className="h-84 w-64 object-contain"
            />
            <ul className="flex h-full flex-1">
              {WASTE_ITEMS.filter((item) => item.bin === bin.id).map((item) => (
                <li
                  key={item.id}
                  className="flex h-full flex-1 flex-col items-center pt-8 text-center text-[length:--spacing(9)] leading-[1.5] text-[#914fac]"
                >
                  <Image
                    src={`/images/waste-sorting/${item.id}.webp`}
                    alt=""
                    width={46}
                    height={42}
                    // Already small, and loaded early by WasteSortingGame.
                    unoptimized
                    className="h-42 w-46 object-contain"
                  />
                  {item.label}
                </li>
              ))}
            </ul>
          </div>
        ))}

        <GameButton
          color="purple"
          className="mt-auto mb-62 h-32 w-62 text-[length:--spacing(14)]"
          onClick={onClose}
        >
          ปิด
        </GameButton>
      </GameCard>
    </div>
  );
}
