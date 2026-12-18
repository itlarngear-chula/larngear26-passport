"use client";

import type { AdminBadgeBoothItem } from "@/types/badges";
import { formatManualCodeDisplay } from "./badge-admin-validation";
import { BoothQrCode } from "./BoothQrCode";

export interface BadgeQrPrintSheetProps {
  booths: ReadonlyArray<AdminBadgeBoothItem>;
}

const PASTEL_HEADER_BANDS = [
  "bg-[#fcacc9] text-[#081738]",
  "bg-[#8efdea] text-[#081738]",
  "bg-[#dbbcf5] text-[#081738]",
  "bg-[#6ee7b7] text-[#081738]",
  "bg-[#ffd8af] text-[#081738]",
  "bg-[#f9eb4c] text-[#081738]",
] as const;

/**
 * Printable A4 grid of all 18 booth QR codes matching Section E design:
 * dashed cut-out cards, pastel department banner (crisp dark-on-white in print),
 * scannable QR PNG, and bold manual code underneath.
 */
export function BadgeQrPrintSheet({ booths }: BadgeQrPrintSheetProps) {
  const sorted = [...booths].sort((a, b) => a.number - b.number);
  const printDate = new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(new Date());

  return (
    <div className="mx-auto max-w-[820px] rounded-2xl border border-[#e5e3d8] bg-white p-6 text-[#081738] shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
      {/* A4 Sheet Header */}
      <div className="mb-5 flex items-center justify-between border-b border-[#e5e3d8] pb-3">
        <p className="font-serif text-sm font-bold tracking-[0.18em] text-[#3f3f95]">
          LARNGEAR PASSPORT · BADGE QR
        </p>
        <p className="text-xs text-[#64748b]">
          ทั้งหมด {sorted.length} บูธ · พิมพ์ {printDate}
        </p>
      </div>

      {/* 2-Column Dashed Cut-Out Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:grid-cols-2 print:gap-4">
        {sorted.map((booth, index) => {
          const bandClass =
            PASTEL_HEADER_BANDS[index % PASTEL_HEADER_BANDS.length];
          return (
            <article
              key={booth.id}
              className="flex break-inside-avoid flex-col items-center rounded-xl border border-dashed border-[#cbd5e1] bg-white p-5 text-center text-[#081738] print:border-[#64748b]"
            >
              <div
                className={`w-full rounded-lg px-3 py-1.5 text-sm font-bold print:border print:border-[#081738] print:bg-transparent print:text-[#081738] ${bandClass}`}
              >
                บูธภาค {booth.abbreviation}
              </div>

              <div className="mt-4">
                <BoothQrCode
                  value={booth.qrToken}
                  label={`บูธ ${booth.number} ${booth.abbreviation}`}
                  size={156}
                />
              </div>

              <p className="mt-3 font-mono text-2xl font-extrabold tracking-[0.2em] text-[#081738]">
                {formatManualCodeDisplay(booth.manualCode)}
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                สแกนด้วยกล้องมือถือ หรือพิมพ์รหัสนี้ในแอป
              </p>
              <p className="mt-0.5 text-[11px] text-[#94a3b8]">
                บูธ #{String(booth.number).padStart(2, "0")} · {booth.name}
                {!booth.isActive ? " (ปิดใช้งานชั่วคราว)" : ""}
              </p>
            </article>
          );
        })}
      </div>

      {/* A4 Footer Guidance */}
      <p className="mt-5 text-center text-[11px] text-[#94a3b8]">
        ตัดตามเส้นประ · ขนาด A4 · QR พิมพ์อย่างน้อย 5 ซม. ให้สแกนได้จากระยะ 1
        เมตร
      </p>
    </div>
  );
}
