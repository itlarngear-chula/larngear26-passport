"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { AuthError } from "@/lib/auth/errors";
import {
  gearAdminClient,
  GearRequestError,
  type GearHouse,
} from "@/lib/gear/admin-client";
import {
  formatDelta,
  formatGear,
  gearButton,
  gearInput,
  gearSection,
  type GearNotice,
} from "./gear-ui";

type Props = {
  houses: Array<GearHouse>;
  queryKey: readonly ["admin-gear", string];
  onNotify?: (notice: GearNotice) => void;
};

const messages: Record<string, string> = {
  INSUFFICIENT_GEAR: "ยอด Gear ของบ้านไม่พอสำหรับการหักครั้งนี้",
  STALE_PREVIEW:
    "ยอดฐานถูกแก้ระหว่างที่เปิดฟอร์ม กรุณาตรวจยอดล่าสุดก่อนบันทึกอีกครั้ง",
  DUPLICATE_OPERATION: "คำขอนี้เคยถูกบันทึกแล้ว กรุณาตรวจยอดและประวัติล่าสุด",
  VALIDATION_ERROR: "ตรวจจำนวน Gear และข้อมูลที่กรอกอีกครั้ง",
  NETWORK_ERROR: "ติดต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองยืนยันอีกครั้ง",
  SESSION_EXPIRED: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง",
  UNAUTHORIZED: "กรุณาเข้าสู่ระบบผู้ดูแลอีกครั้ง",
  FORBIDDEN: "บัญชีนี้ไม่มีสิทธิ์แก้ยอด Gear",
};
const positiveButton =
  "rounded-lg bg-[#403064] px-4 py-2 text-sm font-semibold text-white enabled:hover:bg-[#5a427f] disabled:opacity-50";
const bases = [1, 2, 3, 4];

function errorCode(error: Error) {
  return error instanceof GearRequestError || error instanceof AuthError
    ? error.code
    : "";
}

function useGearNotice(onNotify?: Props["onNotify"]) {
  const [notice, setNotice] = useState<GearNotice | null>(null);
  return {
    notice,
    clear: () => setNotice(null),
    announce(type: GearNotice["type"], message: string) {
      const next = { type, message };
      setNotice(next);
      onNotify?.(next);
    },
  };
}

function Notice({ notice }: { notice: GearNotice | null }) {
  if (!notice) return null;
  return (
    <p
      role={notice.type === "error" ? "alert" : "status"}
      className={
        notice.type === "error"
          ? "text-sm text-red-800"
          : "text-sm text-emerald-800"
      }
    >
      {notice.message}
    </p>
  );
}

function HouseSelect({
  houses,
  value,
  onChange,
}: {
  houses: Props["houses"];
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id}>บ้าน</label>
      <select
        id={id}
        required
        className={gearInput}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">เลือกบ้าน</option>
        {houses.map((house) => (
          <option key={house.houseId} value={house.houseId}>
            {house.houseName}
          </option>
        ))}
      </select>
    </div>
  );
}

export function GearBaseEntry({ houses, queryKey, onNotify }: Props) {
  const query = useQueryClient();
  const baseField = useId();
  const [houseId, setHouseId] = useState("");
  const [base, setBase] = useState("");
  const [draft, setDraft] = useState<{
    value: string;
    previousTarget: number;
  } | null>(null);
  const notice = useGearNotice(onNotify);
  const targetKey = [...queryKey, "base-target", houseId, base] as const;
  const target = useQuery({
    queryKey: targetKey,
    queryFn: ({ signal }) => gearAdminClient.baseTarget(houseId, base, signal),
    enabled: !!houseId && !!base,
    staleTime: 0,
    retry: false,
  });
  const save = useMutation({
    mutationFn: (input: {
      targetGear: number;
      previousTarget: number;
      operationId: string;
    }) => gearAdminClient.saveBase(houseId, base, input),
    onMutate: () =>
      onNotify?.({ type: "loading", message: "กำลังบันทึกคะแนนฐาน…" }),
    onSuccess: (result) => {
      query.setQueryData(targetKey, { targetGear: result.targetGear });
      setDraft(null);
      notice.announce(
        "success",
        result.delta === 0
          ? "ยอดฐานเท่าเดิม"
          : "บันทึกคะแนนฐานแล้ว · ส่วนต่าง " +
              formatDelta(result.delta) +
              " Gear",
      );
    },
    onError: (error) => {
      const code = errorCode(error);
      if (code === "STALE_PREVIEW" || code === "DUPLICATE_OPERATION")
        setDraft(null);
      notice.announce("error", messages[code] ?? "บันทึกคะแนนฐานไม่สำเร็จ");
    },
    onSettled: () => query.invalidateQueries({ queryKey }),
  });
  const previousTarget = draft?.previousTarget ?? target.data?.targetGear;
  const amountText =
    draft?.value ??
    (previousTarget === undefined ? "" : String(previousTarget));
  const amount = Number(amountText);
  const valid =
    previousTarget !== undefined &&
    amountText !== "" &&
    Number.isSafeInteger(amount) &&
    amount >= 0;
  function edit(value: string) {
    if (previousTarget !== undefined) setDraft({ value, previousTarget });
  }
  function select(set: (value: string) => void, value: string) {
    set(value);
    setDraft(null);
    save.reset();
    notice.clear();
  }
  return (
    <section className={gearSection} aria-label="กรอกคะแนนรายฐาน">
      <h2 className="text-lg font-semibold">กรอกคะแนนรายฐาน</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid || save.isPending) return;
          const last = save.variables;
          const operationId =
            save.isError &&
            last?.targetGear === amount &&
            last.previousTarget === previousTarget
              ? last.operationId
              : crypto.randomUUID();
          notice.clear();
          save.mutate({ targetGear: amount, previousTarget, operationId });
        }}
      >
        <fieldset
          disabled={save.isPending}
          className="min-w-0 space-y-3 text-sm"
        >
          <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3">
            <HouseSelect
              houses={houses}
              value={houseId}
              onChange={(value) => select(setHouseId, value)}
            />
            <div className="grid min-w-0 gap-1">
              <label htmlFor={baseField}>ฐาน Day 1</label>
              <select
                id={baseField}
                required
                className={gearInput}
                value={base}
                onChange={(event) => select(setBase, event.target.value)}
              >
                <option value="">เลือกฐาน</option>
                {bases.map((id) => (
                  <option key={id} value={"day1-base" + id}>
                    ฐาน {id}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {!!houseId && !!base && target.isPending && (
            <p role="status">กำลังโหลด Gear ของฐาน…</p>
          )}
          {target.isError && (
            <p role="alert">
              โหลดยอดฐานไม่สำเร็จ{" "}
              <button
                className={gearButton}
                type="button"
                onClick={() => void target.refetch()}
              >
                ลองใหม่
              </button>
            </p>
          )}
          {previousTarget !== undefined && (
            <>
              <div className="flex flex-wrap gap-2">
                <button
                  className={gearButton}
                  type="button"
                  onClick={() => edit("10000")}
                >
                  ชนะ 10,000
                </button>
                <button
                  className={gearButton}
                  type="button"
                  onClick={() => edit("7500")}
                >
                  แพ้ 7,500
                </button>
              </div>
              <label className="grid min-w-0 gap-1">
                ยอด Gear ที่ต้องการสำหรับฐานนี้
                <input
                  className={gearInput}
                  type="number"
                  min={0}
                  step={1}
                  required
                  value={amountText}
                  onChange={(event) => edit(event.target.value)}
                />
              </label>
              <p className="tabular-nums">
                ยอดเดิม {formatGear(previousTarget)}
                {valid && (
                  <> · ส่วนต่าง {formatDelta(amount - previousTarget)} Gear</>
                )}
              </p>
              <button
                type="submit"
                className={positiveButton}
                disabled={!valid}
              >
                {save.isPending ? "กำลังบันทึก…" : "บันทึกคะแนนฐาน"}
              </button>
            </>
          )}
        </fieldset>
      </form>
      <Notice notice={notice.notice} />
    </section>
  );
}

type Adjustment = Parameters<typeof gearAdminClient.adjust>[0];

export function GearAdjustment({ houses, queryKey, onNotify }: Props) {
  const query = useQueryClient();
  const directionField = useId();
  const [houseId, setHouseId] = useState("");
  const [direction, setDirection] = useState("credit");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [review, setReview] = useState<Adjustment | null>(null);
  const [outcomeUnknown, setOutcomeUnknown] = useState(false);
  const notice = useGearNotice(onNotify);
  const amount = Number(value);
  const house = houses.find((item) => item.houseId === houseId);
  const valid =
    !!house &&
    value !== "" &&
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    !!reason.trim();
  function finish() {
    setReview(null);
    setValue("");
    setReason("");
    setOutcomeUnknown(false);
  }
  const save = useMutation({
    mutationFn: gearAdminClient.adjust,
    onMutate: () => onNotify?.({ type: "loading", message: "กำลังปรับ Gear…" }),
    onSuccess: ({ transaction }) => {
      finish();
      notice.announce(
        "success",
        "ปรับ Gear แล้ว " + formatDelta(transaction.amount) + " Gear",
      );
    },
    onError: (error) => {
      const code = errorCode(error);
      if (code === "DUPLICATE_OPERATION") {
        finish();
        notice.announce(
          "success",
          "คำขอนี้บันทึกแล้ว กรุณาตรวจยอดและประวัติล่าสุด",
        );
        return;
      }
      if (
        ["INSUFFICIENT_GEAR", "VALIDATION_ERROR", "HOUSE_NOT_FOUND"].includes(
          code,
        )
      ) {
        setOutcomeUnknown(false);
      } else if (
        !["UNAUTHORIZED", "SESSION_EXPIRED", "FORBIDDEN"].includes(code)
      ) {
        setOutcomeUnknown(true);
      }
      const uncertain = ![
        "INSUFFICIENT_GEAR",
        "VALIDATION_ERROR",
        "HOUSE_NOT_FOUND",
        "UNAUTHORIZED",
        "SESSION_EXPIRED",
        "FORBIDDEN",
      ].includes(code);
      notice.announce(
        "error",
        uncertain
          ? "ยังยืนยันไม่ได้ว่าบันทึกสำเร็จหรือไม่ กดลองยืนยันรายการเดิมซ้ำได้"
          : (messages[code] ?? "ปรับ Gear ไม่สำเร็จ"),
      );
    },
    onSettled: () => query.invalidateQueries({ queryKey }),
  });
  return (
    <section className={gearSection} aria-label="ปรับ Gear ด้วยมือ">
      <h2 className="text-lg font-semibold">ปรับ Gear ด้วยมือ</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid || review || save.isPending) return;
          notice.clear();
          setReview({
            houseId,
            amount: direction === "debit" ? -amount : amount,
            reason: reason.trim(),
            operationId: crypto.randomUUID(),
          });
        }}
      >
        <fieldset
          disabled={!!review || save.isPending}
          className="min-w-0 space-y-3 text-sm"
        >
          <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3">
            <HouseSelect
              houses={houses}
              value={houseId}
              onChange={setHouseId}
            />
            <div className="grid min-w-0 gap-1">
              <label htmlFor={directionField}>ประเภทการปรับ</label>
              <select
                id={directionField}
                className={gearInput}
                value={direction}
                onChange={(event) => setDirection(event.target.value)}
              >
                <option value="credit">เพิ่ม Gear</option>
                <option value="debit">หัก Gear</option>
              </select>
            </div>
          </div>
          <label className="grid min-w-0 gap-1">
            จำนวน Gear ที่จะปรับ
            <input
              className={gearInput}
              type="number"
              min={1}
              step={1}
              required
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
          <label className="grid min-w-0 gap-1">
            เหตุผล
            <textarea
              className={gearInput}
              required
              maxLength={300}
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <button className={gearButton} type="submit" disabled={!valid}>
            ตรวจสอบการปรับยอด
          </button>
        </fieldset>
      </form>
      {review && (
        <div className="space-y-2 rounded-lg bg-[#eee6fa] p-3 text-sm">
          <h3 className="font-semibold">ยืนยันการปรับ Gear</h3>
          <p>
            {house?.houseName} · {formatDelta(review.amount)} Gear
          </p>
          <p className="break-words">{review.reason}</p>
          <div className="flex flex-wrap gap-2">
            <button
              className={positiveButton}
              type="button"
              disabled={save.isPending}
              onClick={() => save.mutate(review)}
            >
              {save.isPending ? "กำลังบันทึก…" : "ยืนยันปรับ Gear"}
            </button>
            <button
              className={gearButton}
              type="button"
              disabled={save.isPending || outcomeUnknown}
              onClick={() => setReview(null)}
            >
              ย้อนกลับไปแก้
            </button>
          </div>
        </div>
      )}
      <Notice notice={notice.notice} />
    </section>
  );
}
