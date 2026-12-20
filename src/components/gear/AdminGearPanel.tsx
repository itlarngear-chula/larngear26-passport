"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import Link from "next/link";
import { useId, useState } from "react";
import { ADMIN_PERMISSIONS } from "@/config/admin-permissions";
import { useAuth } from "@/hooks/useAuth";
import { AuthError } from "@/lib/auth/errors";
import { gearAdminClient, gearSourceLabels } from "@/lib/gear/admin-client";
import { GearExport } from "./GearExport";
import { GearImport } from "./GearImport";
import { GearAdjustment, GearBaseEntry } from "./GearWriteForms";

import {
  formatDelta,
  formatGear,
  gearButton,
  gearSection,
  gearInput,
  gearTable,
  type GearNotice,
} from "./gear-ui";
const gearRefreshInterval = 5_000;
const gearUpdatedAt = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: "Asia/Bangkok",
});
const date = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Bangkok",
});

export function AdminGearPanel({
  onNotify,
}: {
  onNotify?: (notice: GearNotice) => void;
}) {
  const auth = useAuth();
  if (auth.status === "loading")
    return <p role="status">กำลังตรวจสอบสิทธิ์…</p>;
  if (auth.error && auth.error.code !== "SESSION_EXPIRED") {
    return (
      <p role="alert">
        ตรวจสอบสิทธิ์ไม่สำเร็จ{" "}
        <button
          type="button"
          className={gearButton}
          onClick={() => void auth.refresh()}
        >
          ลองใหม่
        </button>
      </p>
    );
  }
  if (!auth.user)
    return (
      <Link className="underline" href="/admin/login?returnTo=%2Fadmin%2Fgear">
        เข้าสู่ระบบผู้ดูแล
      </Link>
    );
  if (auth.user.role !== "admin")
    return <p role="alert">หน้านี้สำหรับผู้ดูแลเท่านั้น</p>;

  const permissions = ADMIN_PERMISSIONS[auth.user.adminRole];
  if (!permissions?.includes("gear.read"))
    return <p role="alert">คุณไม่มีสิทธิ์ดูข้อมูล Gear</p>;
  return (
    <GearTables
      key={auth.user.id}
      adminId={auth.user.id}
      canWrite={permissions.includes("gear.write")}
      canRecalculate={permissions.includes("gear.recalculate")}
      onNotify={onNotify}
    />
  );
}

function GearTables({
  adminId,
  canWrite,
  canRecalculate,
  onNotify,
}: {
  adminId: string;
  canWrite: boolean;
  canRecalculate: boolean;
  onNotify?: (notice: GearNotice) => void;
}) {
  const query = useQueryClient();
  const filterId = useId();
  const [entryMode, setEntryMode] = useState<"import" | "base" | "adjust">(
    "import",
  );
  const entryModes = [
    { id: "import", label: "นำเข้า CSV" },
    { id: "base", label: "กรอกคะแนนฐาน" },
    { id: "adjust", label: "ปรับยอด Gear" },
  ] as const;
  const [houseId, setHouseId] = useState("");
  const [source, setSource] = useState("");
  const key = ["admin-gear", adminId] as const;
  const refreshGear = () => query.invalidateQueries({ queryKey: key });
  const [recalculationNotice, setRecalculationNotice] =
    useState<GearNotice | null>(null);
  function reportRecalculation(notice: GearNotice) {
    setRecalculationNotice(notice);
    onNotify?.(notice);
  }
  const recalculate = useMutation({
    mutationFn: gearAdminClient.recalculate,
    onMutate: () =>
      reportRecalculation({ type: "loading", message: "กำลังคำนวณ Gear…" }),
    onSuccess: ({ changed }) =>
      reportRecalculation({
        type: "success",
        message: changed
          ? "คำนวณแล้ว · บันทึกส่วนต่าง " + formatGear(changed) + " รายการ"
          : "คำนวณแล้ว · ยอดเท่าเดิม",
      }),
    onError: () =>
      reportRecalculation({
        type: "error",
        message: "คำนวณ Gear ไม่สำเร็จ กรุณาลองอีกครั้ง",
      }),
    onSettled: refreshGear,
  });
  const retry = (count: number, error: Error) =>
    count < 1 &&
    !(
      error instanceof AuthError &&
      error.status !== null &&
      error.status < 500
    );
  const houses = useQuery({
    queryKey: [...key, "houses"],
    queryFn: ({ signal }) => gearAdminClient.houses(signal),
    refetchInterval: gearRefreshInterval,
    retry,
  });
  const gameSummary = useQuery({
    queryKey: [...key, "game-summary"],
    queryFn: ({ signal }) => gearAdminClient.gameSummary(signal),
    refetchInterval: gearRefreshInterval,
    retry,
  });
  const history = useInfiniteQuery({
    queryKey: [...key, "history", houseId, source],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      gearAdminClient.history({ houseId, source, cursor: pageParam, signal }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry,
  });
  const houseList = houses.data?.items ?? [];
  const names = new Map(
    houseList.map((house) => [house.houseId, house.houseName]),
  );
  const entries = history.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <div
        className={
          canWrite
            ? "grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6"
            : "grid min-w-0 gap-4"
        }
      >
        <section className={gearSection}>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">ยอด Gear รายบ้าน</h2>
          </div>
          <GearExport />
          {houses.isPending && <p role="status">กำลังโหลดยอด…</p>}
          {houses.isError && (
            <p role="alert">
              โหลดยอดไม่สำเร็จ{" "}
              <button
                className={gearButton}
                onClick={() => void houses.refetch()}
              >
                ลองใหม่
              </button>
            </p>
          )}
          {houses.isSuccess && !houseList.length && <p>ยังไม่มีบัญชี Gear</p>}
          {!!houseList.length && (
            <table aria-label="ยอด Gear รายบ้าน" className={gearTable}>
              <thead>
                <tr>
                  <th>บ้าน</th>
                  <th className="text-right">Gear คงเหลือ</th>
                </tr>
              </thead>
              <tbody>
                {houseList.map((house) => (
                  <tr key={house.houseId}>
                    <td className="font-medium">{house.houseName}</td>
                    <td className="text-right font-semibold tabular-nums">
                      {formatGear(house.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        {canWrite && (
          <div
            className={
              gearSection +
              " [&>div>section]:space-y-3 [&>div>section]:border-0 [&>div>section]:bg-transparent [&>div>section]:p-0 [&>div>section]:shadow-none"
            }
          >
            <div
              role="group"
              aria-label="เลือกงานจัดการ Gear"
              className="grid grid-cols-3 items-stretch gap-1 rounded-xl border border-[#ddd3ef] bg-[#f0e8f7] p-1"
            >
              {entryModes.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={mode.id === entryMode}
                  onClick={() => setEntryMode(mode.id)}
                  className="min-h-11 min-w-0 rounded-lg px-1 py-2 text-xs leading-tight font-semibold text-[#503f6e] hover:bg-[#e8dcef] aria-pressed:bg-[#403064] aria-pressed:text-white sm:px-3 sm:text-sm"
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <div hidden={entryMode !== "import"}>
              <GearImport
                active={entryMode === "import"}
                names={names}
                onNotify={onNotify}
                onCommitted={refreshGear}
              />
            </div>
            <div hidden={entryMode !== "base"}>
              <GearBaseEntry
                houses={houseList}
                queryKey={key}
                onNotify={onNotify}
              />
            </div>
            <div hidden={entryMode !== "adjust"}>
              <GearAdjustment
                houses={houseList}
                queryKey={key}
                onNotify={onNotify}
              />
            </div>
          </div>
        )}
      </div>
      <section className={gearSection}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-semibold">สรุป Gear จากเกม</h2>
          {canRecalculate && (
            <button
              type="button"
              className={gearButton}
              disabled={recalculate.isPending}
              onClick={() => recalculate.mutate()}
            >
              {recalculate.isPending ? "กำลังคำนวณ…" : "คำนวณใหม่"}
            </button>
          )}
        </div>
        {canRecalculate && recalculationNotice && (
          <p
            role={recalculationNotice.type === "error" ? "alert" : "status"}
            className="text-sm"
          >
            {recalculationNotice.message}
          </p>
        )}
        {gameSummary.isPending && <p role="status">กำลังโหลดสรุป Gear…</p>}
        {gameSummary.isError && (
          <p role="alert">
            โหลดสรุป Gear ไม่สำเร็จ{" "}
            <button
              type="button"
              className={gearButton}
              onClick={() => void gameSummary.refetch()}
            >
              ลองใหม่
            </button>
          </p>
        )}
        {gameSummary.data && (
          <>
            <p className="text-sm text-[#5c5475]">
              บันทึก Gear ล่าสุด{" "}
              {gameSummary.data.updatedAt ? (
                <time dateTime={gameSummary.data.updatedAt}>
                  {gearUpdatedAt.format(new Date(gameSummary.data.updatedAt))}{" "}
                  น.
                </time>
              ) : (
                "ยังไม่มีรายการ"
              )}
            </p>
            <p className="text-sm text-[#5c5475]">
              เฉพาะ Day 1–3 (22–24 ธ.ค.) บรรทัดบนคือ Gear ตามสูตรก่อนใช้เพดานรวม
              บรรทัดล่างคือข้อมูลดิบ
            </p>
            <div
              tabIndex={0}
              role="region"
              aria-label="พื้นที่เลื่อนตารางสรุป Gear จากเกม"
              className="w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-lg"
            >
              <table className={gearTable} aria-label="สรุป Gear จากเกม">
                <thead>
                  <tr>
                    <th>บ้าน</th>
                    <th className="text-right">Wordle</th>
                    <th className="text-right">เกมขยะ</th>
                    <th className="text-right">Gear ที่บันทึก</th>
                  </tr>
                </thead>
                <tbody>
                  {gameSummary.data.items.map((row) => {
                    const sources = [
                      {
                        ...row.wordle,
                        rawLabel: "ตอบถูก",
                        raw:
                          row.wordle.dailyCorrect?.map(formatGear).join("/") ??
                          null,
                      },
                      {
                        ...row.wasteSorting,
                        rawLabel: "คะแนนดิบ",
                        raw:
                          row.wasteSorting.rawScore === null
                            ? null
                            : formatGear(row.wasteSorting.rawScore),
                      },
                    ];
                    return (
                      <tr key={row.houseId}>
                        <td className="break-words">
                          {names.get(row.houseId) ?? row.houseId}
                        </td>
                        {sources.map(({ rawLabel, raw, calculated }, index) => (
                          <td key={index} className="text-right tabular-nums">
                            <div className="font-semibold">
                              {calculated === null
                                ? "—"
                                : formatGear(calculated)}
                            </div>
                            <div className="text-xs text-[#5c5475]">
                              {raw === null ? (
                                "รอข้อมูล"
                              ) : (
                                <>
                                  <span className="block sm:inline">
                                    {rawLabel}{" "}
                                  </span>
                                  <span className="whitespace-nowrap">
                                    {raw}
                                  </span>
                                </>
                              )}
                            </div>
                          </td>
                        ))}
                        <td className="text-right font-semibold tabular-nums">
                          {formatGear(
                            sources.reduce(
                              (total, item) => total + item.posted,
                              0,
                            ),
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      <section className={gearSection}>
        <h2 className="text-lg font-semibold">ประวัติ Gear</h2>
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <div className="grid min-w-0 gap-1 text-sm">
            <label htmlFor={filterId + "-house"}>บ้าน</label>
            <select
              id={filterId + "-house"}
              className={gearInput}
              value={houseId}
              onChange={(event) => setHouseId(event.target.value)}
            >
              <option value="">ทุกบ้าน</option>
              {houseList.map((house) => (
                <option key={house.houseId} value={house.houseId}>
                  {house.houseName}
                </option>
              ))}
            </select>
          </div>
          <div className="grid min-w-0 gap-1 text-sm">
            <label htmlFor={filterId + "-source"}>แหล่งที่มา</label>
            <select
              id={filterId + "-source"}
              className={gearInput}
              value={source}
              onChange={(event) => setSource(event.target.value)}
            >
              <option value="">ทุกแหล่ง</option>
              {Object.entries({
                base_activity: gearSourceLabels.base_activity,
                manual: gearSourceLabels.manual,
              }).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        {history.isPending && <p role="status">กำลังโหลดประวัติ…</p>}
        {history.isError && (
          <p role="alert">
            โหลดประวัติไม่สำเร็จ{" "}
            <button
              className={gearButton}
              onClick={() =>
                void (history.isFetchNextPageError
                  ? history.fetchNextPage()
                  : history.refetch())
              }
            >
              ลองใหม่
            </button>
          </p>
        )}
        {history.isSuccess && !entries.length && (
          <p>ยังไม่มีรายการตรงกับตัวกรอง</p>
        )}
        {!!entries.length && (
          <div
            className="w-full min-w-0 overflow-x-auto overscroll-x-contain rounded-lg"
            role="region"
            aria-label="พื้นที่เลื่อนตารางประวัติ"
            tabIndex={0}
          >
            <table
              aria-label="ประวัติ Gear"
              className={gearTable + " min-w-[36rem]"}
            >
              <thead>
                <tr>
                  <th>วันที่และเวลา</th>
                  <th>บ้าน</th>
                  <th>แหล่งที่มา</th>
                  <th className="text-right">ส่วนต่าง</th>
                  <th className="text-right">ยอดหลังรายการ</th>
                  <th>ผู้บันทึก</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="whitespace-nowrap">
                      {date.format(new Date(entry.createdAt))}
                    </td>
                    <td className="whitespace-nowrap">
                      {names.get(entry.houseId) ?? entry.houseId}
                    </td>
                    <td>
                      {gearSourceLabels[entry.source]}
                      <div className="text-xs text-[#5c5475]">
                        {entry.reason ?? entry.sourceRef}
                      </div>
                    </td>
                    <td className="text-right font-semibold tabular-nums">
                      {formatDelta(entry.amount)}
                    </td>
                    <td className="text-right tabular-nums">
                      {formatGear(entry.balanceAfter)}
                    </td>
                    <td className="max-w-40 text-xs break-all">
                      {entry.adminId ?? "ระบบ"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {history.hasNextPage && (
          <button
            type="button"
            className={gearButton}
            disabled={history.isFetching}
            onClick={() => void history.fetchNextPage()}
          >
            {history.isFetchingNextPage ? "กำลังโหลด…" : "โหลดรายการเพิ่ม"}
          </button>
        )}
      </section>
    </div>
  );
}
