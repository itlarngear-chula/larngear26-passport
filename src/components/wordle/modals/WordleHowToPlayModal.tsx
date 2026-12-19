"use client";

import { WordleOrnateCard } from "../screens/WordleOrnateCard";

export interface WordleHowToPlayModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * "เล่นยังไง" & "Bonus" rules modal matching Figma frame `872:4153`
 * with the confirmed camp rules from IT-208 / IT-216.
 */
export function WordleHowToPlayModal({
  open,
  onClose,
}: WordleHowToPlayModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="wordle-howto-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#081738]/70 p-3 backdrop-blur-xs"
    >
      <WordleOrnateCard variant="tall" className="max-h-[92dvh]">
        <div className="w-full space-y-5 overflow-y-auto pr-1 text-[#914fac]">
          <section>
            <h2
              id="wordle-howto-title"
              className="text-center text-[28px] font-semibold text-[#80329f]"
            >
              เล่นยังไง
            </h2>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[14px] leading-snug">
              <li>
                ในแต่ละวันจะมีคำศัพท์ปริศนาให้ทายวันละ{" "}
                <strong className="font-bold">1 คำ</strong> (ทั้งหมด 3 วัน — รับ
                10,000 Gear ต่อวัน Day 1–3, ปิดเกมวันที่ 3 เวลา 23:59 น.)
              </li>
              <li>
                คำศัพท์และคำใบ้ (Hint) ของแต่ละวันจะเปิดตั้งแต่เวลา{" "}
                <strong className="font-bold">18:00 น.</strong>{" "}
                และปิดรับคำตอบเวลา{" "}
                <strong className="font-bold">23:59 น.</strong>
              </li>
              <li>
                ส่งคำตอบประจำวันได้{" "}
                <strong className="font-bold">วันละ 1 ครั้งเท่านั้น</strong>{" "}
                กรุณาตรวจคำตอบให้ดีก่อนกดส่ง (วันที่ 1–2 รับคะแนน Gear ให้บ้าน)
              </li>
            </ul>
          </section>

          <section>
            <h3 className="text-center text-[28px] font-semibold text-[#80329f]">
              Bonus
            </h3>
            <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[14px] leading-snug">
              <li>
                คำศัพท์โบนัสจะปลดล็อกเมื่อน้องตอบคำประจำ{" "}
                <strong className="font-bold">วันที่ 3 ถูกต้อง</strong>
              </li>
              <li>
                สามารถทายคำโบนัสได้{" "}
                <strong className="font-bold">ไม่จำกัดจำนวนครั้ง</strong>{" "}
                พร้อมดูสีตัวอักษรหลังทายแต่ละรอบ
              </li>
              <li>
                คำโบนัสเป็นด่านท้าทายพิเศษสนุก ๆ ไม่มีคะแนน Gear เพิ่มเติม
              </li>
            </ul>
          </section>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 inline-flex h-[36px] min-w-[84px] items-center justify-center rounded-full bg-gradient-to-b from-[#f3d2fe] to-[#e2a0f8] px-6 text-[14px] font-semibold text-[#7f26ba] shadow-sm transition hover:brightness-95 active:scale-95"
        >
          ปิด
        </button>
      </WordleOrnateCard>
    </div>
  );
}
