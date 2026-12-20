"use client";

import { useMutation } from "@tanstack/react-query";
import { useId, useState } from "react";
import { gearAdminClient } from "@/lib/gear/admin-client";
import { gearButton, gearInput } from "./gear-ui";

export function GearExport() {
  const periodId = useId();
  const [period, setPeriod] = useState<"day1-2" | "all">("day1-2");
  const download = useMutation({
    mutationFn: gearAdminClient.exportCsv,
    onSuccess: (csv, selectedPeriod) => {
      const url = URL.createObjectURL(csv);
      const link = document.createElement("a");
      link.href = url;
      link.download = `lg26-gear-${selectedPeriod}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });

  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault();
        download.mutate(period);
      }}
    >
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid min-w-0 gap-1 text-sm">
          <label htmlFor={periodId}>ช่วงวันสำหรับส่งให้ Acty</label>
          <select
            id={periodId}
            className={gearInput}
            value={period}
            disabled={download.isPending}
            onChange={(event) =>
              setPeriod(event.target.value === "all" ? "all" : "day1-2")
            }
          >
            <option value="day1-2">Day 1–2</option>
            <option value="all">ทุกวัน</option>
          </select>
        </div>
        <button
          type="submit"
          className={gearButton}
          disabled={download.isPending}
        >
          {download.isPending ? "กำลังเตรียมไฟล์…" : "ดาวน์โหลด CSV"}
        </button>
      </div>
      {download.isError && (
        <p role="alert" className="text-sm text-red-800">
          ดาวน์โหลด CSV ไม่สำเร็จ กรุณาลองอีกครั้ง
        </p>
      )}
    </form>
  );
}
