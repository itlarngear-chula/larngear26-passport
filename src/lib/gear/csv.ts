import { parseCsvRecords } from "../../../scripts/csv";

type House = { id: string; name: string };
type Target = {
  row: number;
  houseId: string;
  base: string;
  targetGear: number;
};
type Issue = { row: number; field: string; message: string };
export const validBase = (v: unknown): v is string =>
  typeof v === "string" && /^[a-z0-9][a-z0-9_-]{0,79}$/.test(v);
const aliases: Record<string, string> = {
  บาหมี่ี่: "บาหมี่",
  บานาน่่า: "บานาน่า",
};

export function parseGearCsv(text: string, houses: Array<House>) {
  const rows: Array<Target> = [],
    errors: Array<Issue> = [],
    pending: Array<Issue> = [];
  const result = { rows, errors, pending };
  function fail(row: number, field: string, message: string) {
    errors.push({ row, field, message });
  }
  function resolve(label: string, row: number) {
    const canonical = Object.hasOwn(aliases, label) ? aliases[label] : label;
    const matches = houses.filter(
      (h) => h.name === canonical || h.id === label,
    );
    if (matches.length === 1) return matches[0].id;
    fail(row, "house", "Unknown or ambiguous house: " + label);
  }
  function number(value: string | undefined, row: number, field: string) {
    if (value && /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value)) {
      const parsed = Number(value.replaceAll(",", ""));
      if (Number.isSafeInteger(parsed)) return parsed;
    }
    fail(row, field, "Expected a nonnegative whole number");
  }
  let records: ReturnType<typeof parseCsvRecords>;
  try {
    records = parseCsvRecords(text, true);
  } catch {
    fail(1, "file", "Invalid CSV syntax");
    return result;
  }
  const lines = new Map(records.map((r) => [r.rowNumber, r.fields]));
  const line = (n: number) => lines.get(n) ?? [];
  if (line(1).join(",") === "base,house,gear") {
    const seen = new Set<string>();
    if (records.length < 2 || records.length > 1001) {
      fail(1, "file", "Expected 1 to 1000 targets");
      return result;
    }
    for (const { rowNumber: row, fields } of records.slice(1)) {
      const [base, label, value] = fields;
      if (fields.length !== 3 || !validBase(base)) {
        fail(row, "base", "Invalid base or column count");
        continue;
      }
      const houseId = resolve(label, row),
        targetGear = number(value, row, "gear");
      if (!houseId || targetGear === undefined) continue;
      const key = houseId + "/" + base;
      if (seen.has(key)) fail(row, "base", "Repeated house/base");
      else rows.push({ row, houseId, base, targetGear });
      seen.add(key);
    }
    return result;
  }
  if (
    line(3).slice(0, 7).join(",") !==
      "บ้าน,กลุ่ม,เกียร์ฐาน 1,เกียร์ฐาน 2,เกียร์ฐาน 3,เกียร์ฐาน 4,เกียร์รวม" ||
    line(23).slice(0, 7).join(",") !==
      "ตำแหน่งฐาน,บ้าน+กลุ่ม,คะแนน,บ้าน,คะแนนรวม,อันดับ,เกียร์ที่ได้"
  ) {
    fail(1, "file", "Expected an Acty Sheet1 CSV or base,house,gear");
    return result;
  }
  const groups = new Map<string, Map<string, number>>();
  for (let row = 4; row <= 19; row++) {
    const [label, group] = line(row);
    const id = resolve(label, row);
    if (!id) continue;
    const pair = groups.get(id) ?? new Map<string, number>();
    if (!["A", "B"].includes(group) || pair.has(group))
      fail(row, "group", "Expected one A and one B per house");
    pair.set(group, row);
    groups.set(id, pair);
  }
  for (const [houseId, pair] of groups) {
    const a = pair.get("A"),
      b = pair.get("B");
    if (!a || !b) {
      fail(a ?? b ?? 4, "group", "Missing A/B pair");
      continue;
    }
    for (let col = 2; col <= 5; col++) {
      const base = "day1-base" + (col - 1);
      const aValue = line(a)[col];
      const bValue = line(b)[col];
      if (!aValue && !bValue) {
        pending.push({
          row: a,
          field: base,
          message: "Waiting for a Day 1 group score",
        });
        continue;
      }
      const aGear = aValue ? number(aValue, a, base) : 0;
      const bGear = bValue ? number(bValue, b, base) : 0;
      if (aGear === undefined || bGear === undefined) continue;
      const targetGear = aGear + bGear;
      if (!Number.isSafeInteger(targetGear)) fail(a, base, "Target too large");
      else rows.push({ row: a, houseId, base, targetGear });
    }
  }
  const players = new Set<string>();
  let complete = true;
  for (let row = 24; row <= 39; row++) {
    const label = line(row)[1] ?? "",
      group = label.slice(-1);
    const id = resolve(label.slice(0, -1), row);
    const key = id + "/" + group;
    if (
      !id ||
      !groups.has(id) ||
      !["A", "B"].includes(group) ||
      players.has(key)
    )
      fail(row, "group", "Invalid or repeated Day 2 group");
    players.add(key);
    if (!line(row)[2]) complete = false;
    else number(line(row)[2], row, "score");
  }
  if (!complete) {
    pending.push({
      row: 24,
      field: "day2-ranking",
      message: "Waiting for all Day 2 group scores",
    });
    return result;
  }
  const ranked = new Set<string>();
  for (let row = 24; row <= 31; row++) {
    const houseId = resolve(line(row)[3], row),
      targetGear = number(line(row)[6], row, "gear");
    if (!houseId || targetGear === undefined) continue;
    if (!groups.has(houseId) || ranked.has(houseId))
      fail(row, "house", "Invalid or repeated ranked house");
    ranked.add(houseId);
    rows.push({ row, houseId, base: "day2-ranking", targetGear });
  }
  return result;
}
