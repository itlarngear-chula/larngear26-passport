import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

interface HouseRow {
  id: string;
  name: string;
}

interface CamperUpsertRow {
  lg_id: string;
  first_name: string | null;
  last_name: string | null;
  nickname: string | null;
  house_id: string | null;
}

interface RowError {
  rowNumber: number;
  lgId: string;
  reason: string;
}

const LG_ID_PATTERN = /^[A-Za-z0-9_-]{2,32}$/;
const BATCH_SIZE = 200;

function loadEnvFile(filePath: string): void {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function parseCsvLine(line: string): Array<string> {
  const fields: Array<string> = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      fields.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  fields.push(current.trim());
  return fields;
}

function parseCsv(content: string): {
  headers: Array<string>;
  rows: Array<{ rowNumber: number; values: Record<string, string> }>;
} {
  const cleanContent = content.replace(/^\uFEFF/, "");
  const lines = cleanContent.split(/\r?\n/);

  let headerLineIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim() !== "") {
      headerLineIndex = i;
      break;
    }
  }

  if (headerLineIndex === -1) {
    throw new Error("CSV file is empty.");
  }

  const headers = parseCsvLine(lines[headerLineIndex]).map((h) =>
    h.toLowerCase(),
  );
  if (!headers.includes("lg_id")) {
    throw new Error(
      `Missing required column "lg_id". Found headers: ${headers.join(", ")}`,
    );
  }

  const rows: Array<{ rowNumber: number; values: Record<string, string> }> = [];
  for (let i = headerLineIndex + 1; i < lines.length; i++) {
    const raw = lines[i];
    if (raw.trim() === "") continue;

    const fields = parseCsvLine(raw);
    const values: Record<string, string> = {};
    for (let col = 0; col < headers.length; col++) {
      values[headers[col]] = fields[col] ?? "";
    }
    rows.push({ rowNumber: i + 1, values });
  }

  return { headers, rows };
}

function toNullable(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function printUsage(): void {
  console.log(
    [
      "Usage:",
      "  node scripts/seed-campers.ts <path-to-csv> [--dry-run]",
      "",
      "Required environment variables:",
      "  SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)",
      "  SUPABASE_SERVICE_ROLE_KEY",
      "",
      "CSV columns:",
      "  lg_id (required), first_name, last_name, nickname, house_name (or house / house_id)",
    ].join("\n"),
  );
}

async function main(): Promise<void> {
  loadEnvFile(resolve(process.cwd(), ".env.local"));
  loadEnvFile(resolve(process.cwd(), ".env"));

  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const fileArg = args.find((arg) => !arg.startsWith("--"));

  if (!fileArg || args.includes("--help") || args.includes("-h")) {
    printUsage();
    process.exit(fileArg ? 0 : 1);
  }

  const csvPath = resolve(process.cwd(), fileArg);
  if (!existsSync(csvPath)) {
    console.error(`Error: CSV file not found at "${csvPath}"`);
    process.exit(1);
  }

  const supabaseUrl =
    process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      "Error: Missing SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and/or SUPABASE_SERVICE_ROLE_KEY.",
    );
    process.exit(1);
  }

  const csvContent = readFileSync(csvPath, "utf8");
  const { rows } = parseCsv(csvContent);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: houses, error: housesError } = await supabase
    .from("houses")
    .select("id, name");

  if (housesError) {
    console.error(`Error loading houses: ${housesError.message}`);
    process.exit(1);
  }

  const houseById = new Map<string, string>();
  const houseByName = new Map<string, string>();
  for (const house of (houses ?? []) as Array<HouseRow>) {
    houseById.set(house.id.toLowerCase(), house.id);
    houseByName.set(house.name.trim().toLowerCase(), house.id);
  }

  const seenLgIds = new Map<string, number>();
  const validRows: Array<CamperUpsertRow> = [];
  const errors: Array<RowError> = [];

  for (const { rowNumber, values } of rows) {
    const rawLgId = values.lg_id?.trim() ?? "";

    if (!rawLgId) {
      errors.push({
        rowNumber,
        lgId: "(empty)",
        reason: "Missing lg_id",
      });
      continue;
    }

    if (!LG_ID_PATTERN.test(rawLgId)) {
      errors.push({
        rowNumber,
        lgId: rawLgId,
        reason:
          "Invalid lg_id format (expected 2-32 alphanumeric, hyphen, or underscore characters)",
      });
      continue;
    }

    const normalizedKey = rawLgId.toLowerCase();
    const firstSeenRow = seenLgIds.get(normalizedKey);
    if (firstSeenRow !== undefined) {
      errors.push({
        rowNumber,
        lgId: rawLgId,
        reason: `Duplicate lg_id in CSV (first seen on row ${firstSeenRow})`,
      });
      continue;
    }
    seenLgIds.set(normalizedKey, rowNumber);

    const rawHouse =
      values.house_id?.trim() ||
      values.house_name?.trim() ||
      values.house?.trim() ||
      "";
    let resolvedHouseId: string | null = null;

    if (rawHouse !== "") {
      const matched =
        houseById.get(rawHouse.toLowerCase()) ??
        houseByName.get(rawHouse.toLowerCase());
      if (!matched) {
        errors.push({
          rowNumber,
          lgId: rawLgId,
          reason: `Unknown house "${rawHouse}"`,
        });
        continue;
      }
      resolvedHouseId = matched;
    }

    validRows.push({
      lg_id: rawLgId,
      first_name: toNullable(values.first_name),
      last_name: toNullable(values.last_name),
      nickname: toNullable(values.nickname),
      house_id: resolvedHouseId,
    });
  }

  let upsertedCount = 0;

  if (!dryRun && validRows.length > 0) {
    for (let i = 0; i < validRows.length; i += BATCH_SIZE) {
      const batch = validRows.slice(i, i + BATCH_SIZE);
      const { error: upsertError } = await supabase
        .from("campers")
        .upsert(batch, { onConflict: "lg_id" });

      if (upsertError) {
        console.error(
          `Error upserting batch starting at index ${i}: ${upsertError.message}`,
        );
        process.exit(1);
      }
      upsertedCount += batch.length;
    }
  }

  console.log(dryRun ? "=== Dry Run Summary ===" : "=== Import Summary ===");
  console.log(`CSV file:      ${csvPath}`);
  console.log(`Total rows:    ${rows.length}`);
  console.log(`Valid rows:    ${validRows.length}`);
  if (!dryRun) {
    console.log(`Upserted rows: ${upsertedCount}`);
  }
  console.log(`Invalid rows:  ${errors.length}`);

  if (errors.length > 0) {
    console.error("\nReported invalid / duplicate rows:");
    for (const err of errors) {
      console.error(`  Row ${err.rowNumber} [${err.lgId}]: ${err.reason}`);
    }
    process.exitCode = 1;
  }
}

main().catch((err: unknown) => {
  console.error(
    "Unexpected error:",
    err instanceof Error ? err.message : String(err),
  );
  process.exit(1);
});
