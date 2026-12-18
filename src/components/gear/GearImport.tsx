"use client";

import { useMutation } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { AuthError } from "@/lib/auth/errors";
import {
  gearAdminClient,
  GearRequestError,
  type GearPreview,
  type ImportIssue,
} from "@/lib/gear/admin-client";
import {
  formatDelta,
  formatGear,
  gearButton,
  gearSection,
  gearInput,
  gearTable,
  type GearNotice,
} from "./gear-ui";

const messages: Record<string, string> = {
  STALE_PREVIEW: "ยอดเปลี่ยนหลังจากแสดงตัวอย่าง กรุณาตรวจไฟล์อีกครั้ง",
  INSUFFICIENT_GEAR: "มีบ้านที่ยอด Gear ไม่พอสำหรับการหักในชุดนี้",
  DUPLICATE_OPERATION:
    "คำขอนี้เคยถูกส่งแล้ว กรุณาตรวจยอดล่าสุดและลองแสดงตัวอย่างอีกครั้ง",
  PAYLOAD_TOO_LARGE: "ไฟล์ใหญ่เกินขนาดที่รองรับ",
  VALIDATION_ERROR: "ตรวจสอบไฟล์ CSV หรือข้อมูลในรายการอีกครั้ง",
  SESSION_EXPIRED: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง",
  UNAUTHORIZED: "กรุณาเข้าสู่ระบบผู้ดูแลอีกครั้ง",
  FORBIDDEN: "บัญชีนี้ไม่มีสิทธิ์นำเข้า Gear",
  NETWORK_ERROR: "ติดต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองอีกครั้ง",
};

function errorCode(error: unknown) {
  return error instanceof GearRequestError || error instanceof AuthError
    ? error.code
    : "";
}

export function GearImport({
  names,
  active,
  onNotify,
  onCommitted,
}: {
  active: boolean;
  names: ReadonlyMap<string, string>;
  onNotify?: (notice: GearNotice) => void;
  onCommitted: () => Promise<void>;
}) {
  const [preview, setPreview] = useState<{
    data: GearPreview;
    operationId: string;
  } | null>(null);
  const [notice, setNotice] = useState<GearNotice | null>(null);

  function notify(type: GearNotice["type"], message: string) {
    const next = { type, message };
    setNotice(next);
    onNotify?.(next);
  }

  const inspect = useMutation({
    mutationFn: gearAdminClient.preview,
    onMutate: () => onNotify?.({ type: "loading", message: "กำลังตรวจไฟล์…" }),
    onSuccess: (data) => {
      setPreview({ data, operationId: crypto.randomUUID() });
      onNotify?.({
        type: "success",
        message: "ตรวจไฟล์แล้ว กรุณาดูตัวอย่างก่อนยืนยัน",
      });
    },
    onError: (error) =>
      notify(
        "error",
        messages[errorCode(error)] ?? "ตรวจไฟล์ไม่สำเร็จ กรุณาลองอีกครั้ง",
      ),
  });
  const save = useMutation({
    mutationFn: (batch: NonNullable<typeof preview>) =>
      gearAdminClient.confirm(batch.data.batchId, batch.operationId),
    onMutate: () =>
      onNotify?.({ type: "loading", message: "กำลังบันทึกคะแนน…" }),
    onSuccess: async (result) => {
      setPreview(null);
      notify(
        "success",
        `บันทึกแล้ว ${formatGear(result.changed)} รายการ · ยอดเดิม ${formatGear(result.unchanged)} รายการ`,
      );
      await onCommitted();
    },
    onError: async (error) => {
      const code = errorCode(error);
      if (code === "BATCH_ALREADY_COMMITTED") {
        setPreview(null);
        notify(
          "success",
          "ชุดนี้ได้รับการยืนยันแล้ว กำลังโหลดข้อมูล Gear ล่าสุด",
        );
        await onCommitted();
        return;
      }
      if (
        code === "STALE_PREVIEW" ||
        code === "DUPLICATE_OPERATION" ||
        code === "BATCH_NOT_FOUND"
      ) {
        setPreview(null);
      }
      if (code === "STALE_PREVIEW" || code === "DUPLICATE_OPERATION")
        void onCommitted();
      notify("error", messages[code] ?? "ยืนยันไม่สำเร็จ กรุณาลองอีกครั้ง");
    },
  });

  const busy = inspect.isPending || save.isPending;
  const data = preview?.data;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const shouldOpen = active && Boolean(data);
    if (shouldOpen && !dialog.open) dialog.showModal();
    if (!shouldOpen && dialog.open) dialog.close();
  }, [active, data]);
  const changed = data?.rows.filter((row) => row.delta !== 0).length ?? 0;
  return (
    <section className={gearSection} aria-busy={busy}>
      <h2 className="text-lg font-semibold">นำเข้าคะแนน Acty</h2>
      <p className="text-sm text-[#5c5475]">
        เลือก CSV จาก Sheet1 ของ Acty เพื่อตรวจส่วนต่างรายบ้านก่อนยืนยัน
      </p>
      <p className="text-sm text-[#5c5475]">
        Day 1 นำเข้าได้เมื่อฐานนั้นมีคะแนนอย่างน้อยหนึ่งกลุ่ม ส่วน Day 2
        ใช้รางวัลตามอันดับเมื่อกรอกครบ 16 กลุ่ม
      </p>
      <div>
        <label className="grid min-w-0 gap-1 text-sm">
          ไฟล์ CSV
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            className={
              gearInput +
              " w-full max-w-full min-w-0 file:mr-3 file:rounded-md file:border-0 file:bg-[#eee6fa] file:px-2 file:py-1 file:text-[#38275f]"
            }
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file || busy) return;
              event.target.value = "";
              setPreview(null);
              setNotice(null);
              inspect.mutate(file);
            }}
          />
        </label>
      </div>
      {inspect.isPending && (
        <p role="status" className="text-sm">
          กำลังตรวจไฟล์…
        </p>
      )}
      {notice && !data && (
        <p
          role={notice.type === "error" ? "alert" : "status"}
          className={
            notice.type === "error" ? "text-red-800" : "text-emerald-800"
          }
        >
          {notice.message}
        </p>
      )}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          if (!save.isPending) setPreview(null);
        }}
        className="fixed inset-0 m-auto max-h-[min(42rem,calc(100dvh_-_1.5rem))] w-[calc(100%_-_1.5rem)] max-w-4xl overflow-hidden rounded-2xl border border-[#ddd3ef] bg-[#fffcf4] p-0 text-[#252446] shadow-xl backdrop:bg-[#101931]/70"
      >
        {data && preview && (
          <div className="flex max-h-[min(42rem,calc(100dvh_-_1.5rem))] min-h-0 flex-col">
            <header className="shrink-0 border-b border-[#eae0f2] px-4 py-4 sm:px-6">
              <h3 id={titleId} className="font-semibold">
                ตัวอย่างส่วนต่าง
              </h3>
              <p className="truncate text-sm text-[#5c5475]">
                {inspect.variables?.name}
              </p>
              <p role="status" className="text-sm">
                เปลี่ยน {formatGear(changed)} รายการ · ยอดเดิม{" "}
                {formatGear(data.rows.length - changed)} รายการ · รอคะแนน{" "}
                {formatGear(data.pending.length)} รายการ
              </p>
            </header>
            <div
              className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3 sm:px-6"
              role="region"
              aria-label="พื้นที่เลื่อนตารางตัวอย่าง"
              tabIndex={0}
            >
              <IssueList
                title="ข้อผิดพลาดที่ต้องแก้ก่อนยืนยัน"
                items={data.errors}
                isError
              />
              <IssueList title="รายการรอคะแนน" items={data.pending} />
              {data.rows.length > 0 && (
                <div
                  className="w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-lg"
                  role="region"
                  aria-label="เลื่อนตารางด้านข้าง"
                  tabIndex={0}
                >
                  <table
                    aria-label="ตัวอย่างส่วนต่าง"
                    className={gearTable + " min-w-[32rem]"}
                  >
                    <thead className="sticky top-0">
                      <tr>
                        <th>แถว</th>
                        <th>บ้าน</th>
                        <th>รายการ</th>
                        <th className="text-right">ยอดเดิม</th>
                        <th className="text-right">ยอดใหม่</th>
                        <th className="text-right">ส่วนต่าง</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map((row) => (
                        <tr key={row.row + "/" + row.houseId + "/" + row.base}>
                          <td>{row.row}</td>
                          <td className="whitespace-nowrap">
                            {names.get(row.houseId) ?? row.houseId}
                          </td>
                          <td>{row.base}</td>
                          <td className="text-right tabular-nums">
                            {formatGear(row.previousTarget)}
                          </td>
                          <td className="text-right tabular-nums">
                            {formatGear(row.targetGear)}
                          </td>
                          <td className="text-right font-semibold tabular-nums">
                            {formatDelta(row.delta)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <footer className="shrink-0 space-y-2 border-t border-[#eae0f2] px-4 py-3 sm:px-6">
              {notice?.type === "error" && (
                <p role="alert" className="text-sm text-red-800">
                  {notice.message}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
                <button
                  type="button"
                  disabled={save.isPending}
                  className={gearButton}
                  onClick={() => setPreview(null)}
                >
                  ปิดตัวอย่าง
                </button>
                <button
                  type="button"
                  disabled={busy || !!data.errors.length || !changed}
                  className="rounded-lg bg-[#403064] px-4 py-2 text-sm font-semibold text-white enabled:hover:bg-[#5a427f] disabled:opacity-50"
                  onClick={() => save.mutate(preview)}
                >
                  {save.isPending ? "กำลังบันทึก…" : "ยืนยันการนำเข้า"}
                </button>
              </div>
            </footer>
          </div>
        )}
      </dialog>
    </section>
  );
}

function IssueList({
  title,
  items,
  isError,
}: {
  title: string;
  items: Array<ImportIssue>;
  isError?: boolean;
}) {
  if (!items.length) return null;
  return (
    <details
      open={isError}
      className={
        isError
          ? "rounded-lg bg-red-50 p-3 text-sm text-red-900"
          : "rounded-lg bg-amber-50 p-3 text-sm text-amber-950"
      }
    >
      <summary className="cursor-pointer font-semibold">
        {title} ({formatGear(items.length)})
      </summary>
      <ul className="mt-2 max-h-48 list-disc overflow-auto pl-5">
        {items.map((issue, index) => (
          <li key={index}>
            แถว {issue.row} · {issue.field} · {issue.message}
          </li>
        ))}
      </ul>
    </details>
  );
}
