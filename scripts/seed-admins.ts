import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";

const STUDENT_ID_PATTERN = /^[0-9]{1,32}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SeedAdminRole = "staff" | "super_admin";

export interface ValidatedAdminSeedRow {
  row: number;
  studentId: string;
  email: string;
  role: SeedAdminRole;
  password: string | null;
}

export interface AdminSeedValidationError {
  row: number;
  field: string;
  message: string;
}

export function generateStrongAdminPassword(): string {
  // 18-char base64url + guaranteed uppercase/lowercase/digit/symbol
  return `${randomBytes(12).toString("base64url")}Aa1!`;
}

export function isValidAdminPassword(password: string): boolean {
  const byteLen = Buffer.byteLength(password, "utf8");
  return password.length >= 12 && byteLen <= 72 && !password.includes("\0");
}

function parseAdminCsvLines(csvText: string): {
  headers: Array<string>;
  rows: Array<{
    rowNumber: number;
    values: Record<string, string>;
    fieldCount: number;
  }>;
} {
  const cleaned = csvText.replace(/^\uFEFF/, "");
  const lines = cleaned
    .split(/\r?\n/)
    .map((line, idx) => ({ line, rowNumber: idx + 1 }))
    .filter(({ line }) => line.trim().length > 0);

  if (lines.length === 0) return { headers: [], rows: [] };

  const splitLine = (raw: string): Array<string> => {
    const fields: Array<string> = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      if (inQuotes) {
        if (ch === '"' && raw[i + 1] === '"') {
          current += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        fields.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    fields.push(current.trim());
    return fields;
  };

  const headers = splitLine(lines[0].line).map((h) => h.toLowerCase());
  const rows: Array<{
    rowNumber: number;
    values: Record<string, string>;
    fieldCount: number;
  }> = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitLine(lines[i].line);
    const values: Record<string, string> = Object.create(null);
    for (let j = 0; j < headers.length; j += 1) {
      values[headers[j]] = cols[j] ?? "";
    }
    rows.push({
      rowNumber: lines[i].rowNumber,
      values,
      fieldCount: cols.length,
    });
  }

  return { headers, rows };
}

export function parseAndValidateAdminSeedCsv(csvText: string): {
  rows: Array<ValidatedAdminSeedRow>;
  errors: Array<AdminSeedValidationError>;
} {
  const parsed = parseAdminCsvLines(csvText);
  const rows: Array<ValidatedAdminSeedRow> = [];
  const errors: Array<AdminSeedValidationError> = [];

  if (!parsed.headers.includes("student_id")) {
    errors.push({
      row: 1,
      field: "headers",
      message: "CSV header must include student_id.",
    });
  }
  if (!parsed.headers.includes("email")) {
    errors.push({
      row: 1,
      field: "headers",
      message: "CSV header must include email.",
    });
  }
  if (errors.length > 0) return { rows, errors };

  const seenStudentIds = new Map<string, number>();
  const seenEmails = new Map<string, number>();

  for (const { rowNumber, values, fieldCount } of parsed.rows) {
    if (fieldCount !== parsed.headers.length) {
      errors.push({
        row: rowNumber,
        field: "columns",
        message: "Column count does not match the header.",
      });
      continue;
    }

    const studentId = (values.student_id ?? "").trim();
    const email = (values.email ?? "").trim().toLowerCase();
    const rawRole = (values.role ?? "").trim().toLowerCase() || "staff";
    const rawPassword = (values.password ?? "").trim();

    if (!STUDENT_ID_PATTERN.test(studentId)) {
      errors.push({
        row: rowNumber,
        field: "student_id",
        message: "Expected 1-32 ASCII digits.",
      });
      continue;
    }
    const dupStudent = seenStudentIds.get(studentId);
    if (dupStudent !== undefined) {
      errors.push({
        row: rowNumber,
        field: "student_id",
        message: `Duplicate student_id (first seen on row ${dupStudent}).`,
      });
      continue;
    }

    if (!EMAIL_PATTERN.test(email)) {
      errors.push({
        row: rowNumber,
        field: "email",
        message: "Expected a valid email address.",
      });
      continue;
    }
    const dupEmail = seenEmails.get(email);
    if (dupEmail !== undefined) {
      errors.push({
        row: rowNumber,
        field: "email",
        message: `Duplicate email (first seen on row ${dupEmail}).`,
      });
      continue;
    }

    if (rawRole !== "staff" && rawRole !== "super_admin") {
      errors.push({
        row: rowNumber,
        field: "role",
        message: 'Expected "staff" or "super_admin".',
      });
      continue;
    }

    if (rawPassword && !isValidAdminPassword(rawPassword)) {
      errors.push({
        row: rowNumber,
        field: "password",
        message: "Password must be 12-72 UTF-8 bytes without null characters.",
      });
      continue;
    }

    seenStudentIds.set(studentId, rowNumber);
    seenEmails.set(email, rowNumber);
    rows.push({
      row: rowNumber,
      studentId,
      email,
      role: rawRole,
      password: rawPassword || null,
    });
  }

  return { rows, errors };
}

export async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const outIdx = args.indexOf("--out");
  const outFile = outIdx >= 0 ? args[outIdx + 1] : undefined;
  const csvPath = args.find(
    (arg, i) => !arg.startsWith("--") && (outIdx < 0 || i !== outIdx + 1),
  );

  if (!csvPath) {
    throw new Error(
      "Usage: npx tsx scripts/seed-admins.ts <admins.csv> [--dry-run] [--out credentials.csv]",
    );
  }

  const csvText = readFileSync(csvPath, "utf8");
  const { rows, errors } = parseAndValidateAdminSeedCsv(csvText);

  if (errors.length > 0) {
    console.error(`Found ${errors.length} validation error(s):`);
    for (const err of errors) {
      console.error(`  Row ${err.row} [${err.field}]: ${err.message}`);
    }
    process.exitCode = 1;
    return;
  }

  if (rows.length === 0) {
    console.log("No admin rows found in CSV.");
    return;
  }

  if (dryRun) {
    console.log(`Dry-run OK: ${rows.length} valid admin row(s) ready to seed.`);
    return;
  }

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }

  const defaultPassword = process.env.LG_ADMIN_DEFAULT_PASSWORD?.trim();
  if (defaultPassword && !isValidAdminPassword(defaultPassword)) {
    throw new Error(
      "LG_ADMIN_DEFAULT_PASSWORD must be 12-72 UTF-8 bytes without null characters.",
    );
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let created = 0;
  let skipped = 0;
  let failed = 0;
  const credentialLines = ["student_id,email,role,password"];

  for (const row of rows) {
    const { data: existing, error: lookupError } = await supabase
      .from("admins")
      .select("id")
      .eq("student_id", row.studentId)
      .maybeSingle();

    if (lookupError) {
      console.error(
        `Row ${row.row} (${row.studentId}): failed to check existing admin.`,
      );
      failed += 1;
      continue;
    }

    if (existing) {
      skipped += 1;
      continue;
    }

    const password =
      row.password ?? defaultPassword ?? generateStrongAdminPassword();

    const { data: account, error: createError } =
      await supabase.auth.admin.createUser({
        email: row.email,
        password,
        email_confirm: true,
      });

    if (createError || !account.user) {
      console.error(
        `Row ${row.row} (${row.studentId}): failed to create Auth account.`,
      );
      failed += 1;
      continue;
    }

    const { error: insertError } = await supabase.from("admins").insert({
      student_id: row.studentId,
      auth_user_id: account.user.id,
      role: row.role,
    });

    if (insertError) {
      const { data: linked } = await supabase
        .from("admins")
        .select("id")
        .eq("auth_user_id", account.user.id)
        .maybeSingle();
      if (!linked) {
        await supabase.auth.admin.deleteUser(account.user.id);
      }
      console.error(
        `Row ${row.row} (${row.studentId}): failed to insert admin record.`,
      );
      failed += 1;
      continue;
    }

    created += 1;
    credentialLines.push(
      `${row.studentId},${row.email},${row.role},${password}`,
    );
  }

  if (outFile && created > 0) {
    writeFileSync(outFile, `\uFEFF${credentialLines.join("\r\n")}\r\n`, {
      encoding: "utf8",
      mode: 0o600,
    });
    console.log(`Wrote ${created} generated credential(s) to ${outFile}`);
  }

  console.log(
    `Admin seed complete: created=${created}, skipped=${skipped}, failed=${failed}`,
  );
  if (failed > 0) process.exitCode = 1;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Batch admin seed failed.",
    );
    process.exitCode = 1;
  });
}
