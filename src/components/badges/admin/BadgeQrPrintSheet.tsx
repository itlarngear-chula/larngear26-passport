"use client";

import type { AdminBadgeBoothItem } from "@/types/badges";
import { formatManualCodeDisplay } from "./badge-admin-validation";
import { BoothQrCode } from "./BoothQrCode";

export interface BadgeQrPrintSheetProps {
  booths: ReadonlyArray<AdminBadgeBoothItem>;
}

/**
 * Printable grid of all 18 booth QR codes with each booth's 8-character manual
 * code printed prominently underneath. Styled for crisp A4 printing.
 */
export function BadgeQrPrintSheet({ booths }: BadgeQrPrintSheetProps) {
  const sorted = [...booths].sort((a, b) => a.number - b.number);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-5">
        {sorted.map((booth) => (
          <article
            key={booth.id}
            className="flex break-inside-avoid flex-col items-center rounded-2xl border-2 border-[#081738]/20 bg-[#feffed] p-5 text-center text-[#081738] shadow-sm print:border-[#081738] print:bg-white print:shadow-none"
          >
            <div className="flex w-full items-center justify-between gap-2 border-b border-[#081738]/15 pb-2">
              <span className="rounded-md bg-[#081738] px-2 py-0.5 text-xs font-bold text-[#feffed] print:border print:border-[#081738] print:bg-transparent print:text-[#081738]">
                บูธ #{booth.number}
              </span>
              <span className="rounded-md bg-[#fcacc9] px-2 py-0.5 text-xs font-bold text-[#081738]">
                {booth.abbreviation}
              </span>
            </div>

            <h3 className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm font-bold text-[#081738]">
              {booth.name}
            </h3>

            <div className="mt-2">
              <BoothQrCode
                value={booth.qrToken}
                label={`บูธ ${booth.number} ${booth.abbreviation}`}
                size={168}
                className="border border-[#081738]/15"
              />
            </div>

            <p className="mt-3 text-[11px] font-medium tracking-wide text-[#081738]/70">
              รหัสบูธ (กรณีสแกนไม่ได้)
            </p>
            <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-[0.22em] text-[#081738]">
              {formatManualCodeDisplay(booth.manualCode)}
            </p>

            {!booth.isActive && (
              <span className="mt-2 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                ปิดใช้งานชั่วคราว
              </span>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
