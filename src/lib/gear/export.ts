import { type NextRequest, NextResponse } from "next/server";
import { CamperApiError } from "@/lib/admin/campers";
import { AUTH_NO_STORE } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import { dbError } from "./service";

const columns = [
  "base_activity",
  "waste_sorting_day_1",
  "waste_sorting_day_2",
  "waste_sorting_day_3",
  "wordle_daily_day_1",
  "wordle_daily_day_2",
  "wordle_daily_day_3",
  "manual",
  "wordle_bonus",
  "badge",
  "other",
] as const;
const day1To2Columns = [
  "base_activity",
  "waste_sorting_day_1",
  "waste_sorting_day_2",
  "wordle_daily_day_1",
  "wordle_daily_day_2",
  "manual",
] as const;

type ExportRow = {
  house_name: string;
  amounts: Partial<Record<(typeof columns)[number], string>>;
  total: string;
};

function houseCell(name: string) {
  const safe = /^[\t\r\n]|^\s*[=+\-@]/u.test(name) ? "'" + name : name;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export async function exportGear(request: NextRequest) {
  const periods = request.nextUrl.searchParams.getAll("period");
  const period = periods[0] ?? "all";
  if (periods.length > 1 || (period !== "all" && period !== "day1-2")) {
    throw new CamperApiError(400, "INVALID_QUERY");
  }
  const day1To2 = period === "day1-2";
  const selectedColumns = day1To2 ? day1To2Columns : columns;
  const { data, error } = await authDatabase().rpc("gear_acty_export", {
    p_day1_2: day1To2,
  });
  dbError(error);

  const header = ["house", ...selectedColumns, "total"].join(",");
  const rows = ((data ?? []) as Array<ExportRow>).map((row) =>
    [
      houseCell(row.house_name),
      ...selectedColumns.map((column) => row.amounts[column] ?? "0"),
      row.total,
    ].join(","),
  );

  return new NextResponse("\uFEFF" + [header, ...rows, ""].join("\r\n"), {
    headers: {
      ...AUTH_NO_STORE,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lg26-gear-${period}.csv"`,
    },
  });
}
