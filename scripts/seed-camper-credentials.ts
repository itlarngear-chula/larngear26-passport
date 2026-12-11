import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { parseCsv } from "./csv.ts";
import { parseCamperCredentials } from "../src/lib/auth/verify-camper.ts";

export async function importCredentials(
  csv: string,
  database: SupabaseClient,
  dryRun = false,
) {
  const { headers, rows } = parseCsv(csv);
  if (!headers.includes("birth_date"))
    throw new Error("Missing birth_date column (DDMMYYYY, Buddhist Era)");
  if (new Set(headers).size !== headers.length)
    throw new Error("Duplicate CSV headers");
  const seen = new Set<string>();
  const credentials: Array<{ camper_id: string; birth_date: string }> = [];
  // Validate every row and resolve every identity before any write.
  for (const { rowNumber, values } of rows) {
    const parsed = parseCamperCredentials({
      identifier: values.lg_id,
      password: values.birth_date,
    });
    if (!parsed)
      throw new Error(
        `Row ${rowNumber}: invalid LG ID or Buddhist Era birth date`,
      );
    if (seen.has(parsed.lgId))
      throw new Error(`Row ${rowNumber}: duplicate LG ID`);
    seen.add(parsed.lgId);
    const { data, error } = await database
      .from("campers")
      .select("id")
      .eq("lg_id", parsed.lgId)
      .maybeSingle();
    if (error) throw new Error(`Row ${rowNumber}: camper lookup failed`);
    if (!data)
      throw new Error(
        `Row ${rowNumber}: unknown LG ID; import camper identities first`,
      );
    credentials.push({ camper_id: data.id, birth_date: parsed.birthDate });
  }
  if (!dryRun && credentials.length) {
    const { error } = await database
      .from("camper_login_credentials")
      .upsert(credentials, { onConflict: "camper_id" });
    if (error)
      throw new Error("Credential import failed; no credentials were written");
  }
  return credentials.length;
}

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((arg) => !arg.startsWith("--"));
  if (!file || args.some((arg) => arg.startsWith("--") && arg !== "--dry-run"))
    throw new Error(
      "Usage: node --env-file=.env.local scripts/seed-camper-credentials.ts <csv> [--dry-run]",
    );
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  const database = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const count = await importCredentials(
    readFileSync(file, "utf8"),
    database,
    args.includes("--dry-run"),
  );
  console.log(
    `${args.includes("--dry-run") ? "Validated" : "Imported"} ${count} credential rows`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Credential import failed",
    );
    process.exitCode = 1;
  });
}
