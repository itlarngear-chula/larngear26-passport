import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";

export interface HouseSeedRow {
  id: string;
  name: string;
  color: string;
  theme_key: string;
  description: string;
  motto: string;
  image_reference: string | null;
}

export interface HousesSeedValidationResult {
  houses: Array<HouseSeedRow>;
  errors: Array<string>;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const THEME_KEY_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;
const DEFAULT_SEED_PATH = "data/houses-seed.json";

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

const ALLOWED_HOUSE_KEYS = new Set([
  "id",
  "name",
  "color",
  "theme_key",
  "description",
  "motto",
  "image_reference",
]);

export interface ParsedHousesSeedCliArgs {
  help: boolean;
  dryRun: boolean;
  refresh: boolean;
  fileArg: string;
}

export function parseHousesSeedCliArgs(
  args: ReadonlyArray<string>,
): { ok: true; value: ParsedHousesSeedCliArgs } | { ok: false; error: string } {
  let help = false;
  let dryRun = false;
  let refresh = false;
  let fileArg: string | null = null;

  for (const arg of args) {
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--refresh") {
      refresh = true;
    } else if (arg.startsWith("-")) {
      return { ok: false, error: `Unknown flag "${arg}".` };
    } else if (fileArg !== null) {
      return { ok: false, error: `Unexpected extra argument "${arg}".` };
    } else {
      fileArg = arg;
    }
  }

  return {
    ok: true,
    value: {
      help,
      dryRun,
      refresh,
      fileArg: fileArg ?? DEFAULT_SEED_PATH,
    },
  };
}

export type ExistingHouseMetadataRow = {
  id: string;
  color: string | null;
  theme_key: string | null;
  description: string | null;
  motto: string | null;
  image_reference: string | null;
};

/**
 * Returns only the metadata columns that are currently NULL in the database
 * and non-NULL in the seed row. This delivers full metadata to databases
 * pre-populated by `supabase/seed.sql` while never overwriting admin edits.
 */
export function computeNullBackfillPatch(
  existing: ExistingHouseMetadataRow,
  seed: HouseSeedRow,
): Partial<Omit<HouseSeedRow, "id" | "name">> {
  const patch: Partial<Omit<HouseSeedRow, "id" | "name">> = {};
  if (existing.color === null && seed.color) patch.color = seed.color;
  if (existing.theme_key === null && seed.theme_key) {
    patch.theme_key = seed.theme_key;
  }
  if (existing.description === null && seed.description) {
    patch.description = seed.description;
  }
  if (existing.motto === null && seed.motto) patch.motto = seed.motto;
  if (existing.image_reference === null && seed.image_reference !== null) {
    patch.image_reference = seed.image_reference;
  }
  return patch;
}

export function validateHousesSeedData(
  raw: unknown,
): HousesSeedValidationResult {
  const errors: Array<string> = [];
  const houses: Array<HouseSeedRow> = [];

  if (typeof raw !== "object" || raw === null) {
    return {
      houses,
      errors: ['Seed JSON root must be an object with a "houses" array.'],
    };
  }

  const record = raw as { houses?: unknown };
  if (!Array.isArray(record.houses)) {
    return { houses, errors: ['Missing or invalid "houses" array.'] };
  }

  if (record.houses.length !== 8) {
    errors.push(`Expected exactly 8 houses, found ${record.houses.length}.`);
  }

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const seenThemes = new Set<string>();

  for (const [idx, item] of record.houses.entries()) {
    const label = `houses[${idx}]`;
    if (typeof item !== "object" || item === null) {
      errors.push(`${label}: must be an object.`);
      continue;
    }
    const h = item as Record<string, unknown>;
    let ok = true;

    for (const key of Object.keys(h)) {
      if (!ALLOWED_HOUSE_KEYS.has(key)) {
        errors.push(`${label}: unknown field "${key}".`);
        ok = false;
      }
    }

    const id = typeof h.id === "string" ? h.id.trim() : "";
    const name = typeof h.name === "string" ? h.name.trim() : "";
    const color = typeof h.color === "string" ? h.color.trim() : "";
    const themeKey = typeof h.theme_key === "string" ? h.theme_key.trim() : "";
    const description =
      typeof h.description === "string" ? h.description.trim() : "";
    const motto = typeof h.motto === "string" ? h.motto.trim() : "";

    let imageRef: string | null = null;
    if (h.image_reference === null || h.image_reference === undefined) {
      imageRef = null;
    } else if (typeof h.image_reference === "string") {
      imageRef = h.image_reference.trim() || null;
    } else {
      errors.push(`${label}: image_reference must be a string or null.`);
      ok = false;
    }

    if (!UUID_PATTERN.test(id)) {
      errors.push(`${label}: invalid UUID "${id}".`);
      ok = false;
    } else if (seenIds.has(id.toLowerCase())) {
      errors.push(`${label}: duplicate house id "${id}".`);
      ok = false;
    }

    if (!name) {
      errors.push(`${label}: name must not be empty.`);
      ok = false;
    } else if (seenNames.has(name.toLowerCase())) {
      errors.push(`${label}: duplicate house name "${name}".`);
      ok = false;
    }

    if (!HEX_COLOR_PATTERN.test(color)) {
      errors.push(`${label}: invalid hex color "${color}" (expected #RRGGBB).`);
      ok = false;
    }

    if (!THEME_KEY_PATTERN.test(themeKey)) {
      errors.push(
        `${label}: invalid theme_key "${themeKey}" (expected lowercase slug).`,
      );
      ok = false;
    } else if (seenThemes.has(themeKey)) {
      errors.push(`${label}: duplicate theme_key "${themeKey}".`);
      ok = false;
    }

    if (!description || description.length > 500) {
      errors.push(`${label}: description must be 1-500 characters.`);
      ok = false;
    }

    if (!motto || motto.length > 160) {
      errors.push(`${label}: motto must be 1-160 characters.`);
      ok = false;
    }

    if (imageRef !== null && imageRef.length > 256) {
      errors.push(`${label}: image_reference exceeds 256 characters.`);
      ok = false;
    }

    if (ok) {
      seenIds.add(id.toLowerCase());
      seenNames.add(name.toLowerCase());
      seenThemes.add(themeKey);
      houses.push({
        id,
        name,
        color,
        theme_key: themeKey,
        description,
        motto,
        image_reference: imageRef,
      });
    }
  }

  return { houses, errors };
}

function printUsage(): void {
  console.log(
    [
      "Usage:",
      "  node scripts/seed-houses.ts [path-to-json] [--dry-run] [--refresh]",
      "",
      "Options:",
      "  --dry-run   Validate the JSON file without writing to the database",
      "  --refresh   Overwrite existing house columns from the seed JSON",
      "",
      `Default file: ${DEFAULT_SEED_PATH}`,
      "Required environment variables:",
      "  SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)",
      "  SUPABASE_SERVICE_ROLE_KEY",
    ].join("\n"),
  );
}

async function main(): Promise<void> {
  loadEnvFile(resolve(process.cwd(), ".env.local"));
  loadEnvFile(resolve(process.cwd(), ".env"));

  const parsedArgs = parseHousesSeedCliArgs(process.argv.slice(2));
  if (!parsedArgs.ok) {
    console.error(`Error: ${parsedArgs.error}`);
    printUsage();
    process.exit(1);
  }

  if (parsedArgs.value.help) {
    printUsage();
    process.exit(0);
  }

  const { dryRun, refresh, fileArg } = parsedArgs.value;
  const seedPath = resolve(process.cwd(), fileArg);

  if (!existsSync(seedPath)) {
    console.error(`Error: Seed file not found at "${seedPath}"`);
    process.exit(1);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(seedPath, "utf8"));
  } catch (err) {
    console.error(
      `Error: Failed to parse JSON "${seedPath}": ${err instanceof Error ? err.message : String(err)}`,
    );
    process.exit(1);
  }

  const { houses, errors } = validateHousesSeedData(parsed);
  if (errors.length > 0) {
    console.error("Validation failed:");
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  if (dryRun) {
    console.log("=== Houses Seed Dry Run ===");
    console.log(`Seed file: ${seedPath}`);
    console.log(`Houses:    ${houses.length}`);
    return;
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

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let insertedCount = 0;
  let backfilledCount = 0;
  let skippedCount = 0;
  let refreshedCount = 0;

  if (refresh) {
    const { error: upsertError } = await supabase
      .from("houses")
      .upsert(houses, { onConflict: "id" });
    if (upsertError) {
      console.error(`Error refreshing houses: ${upsertError.message}`);
      process.exit(1);
    }
    refreshedCount = houses.length;
  } else {
    const { data: existingRows, error: fetchError } = await supabase
      .from("houses")
      .select("id,color,theme_key,description,motto,image_reference")
      .in(
        "id",
        houses.map((h) => h.id),
      );

    if (fetchError) {
      console.error(`Error reading existing houses: ${fetchError.message}`);
      process.exit(1);
    }

    const existingById = new Map<string, ExistingHouseMetadataRow>(
      ((existingRows ?? []) as Array<ExistingHouseMetadataRow>).map((row) => [
        row.id,
        row,
      ]),
    );

    const missing = houses.filter((h) => !existingById.has(h.id));
    if (missing.length > 0) {
      const { error: insertError } = await supabase
        .from("houses")
        .upsert(missing, { onConflict: "id", ignoreDuplicates: true });
      if (insertError) {
        console.error(`Error inserting houses: ${insertError.message}`);
        process.exit(1);
      }
      insertedCount = missing.length;
    }

    for (const house of houses) {
      const existing = existingById.get(house.id);
      if (!existing) continue;
      const patch = computeNullBackfillPatch(existing, house);
      if (Object.keys(patch).length === 0) {
        skippedCount += 1;
        continue;
      }
      const { error: updateError } = await supabase
        .from("houses")
        .update(patch)
        .eq("id", house.id);
      if (updateError) {
        console.error(
          `Error backfilling house ${house.id}: ${updateError.message}`,
        );
        process.exit(1);
      }
      backfilledCount += 1;
    }
  }

  // Flag any campers who still have no house assigned (per IT-02-BE-01 AC)
  const { data: unassigned, error: unassignedError } = await supabase
    .from("campers")
    .select("lg_id")
    .is("house_id", null)
    .order("lg_id");

  if (unassignedError) {
    console.error(
      `Error checking unassigned campers: ${unassignedError.message}`,
    );
    process.exit(1);
  }

  console.log("=== Houses Seed Summary ===");
  console.log(`Seed file:          ${seedPath}`);
  if (refresh) {
    console.log(`Houses refreshed:   ${refreshedCount}`);
  } else {
    console.log(`Houses inserted:    ${insertedCount}`);
    console.log(`Houses backfilled:  ${backfilledCount}`);
    console.log(`Houses unchanged:   ${skippedCount}`);
  }
  console.log(`Unassigned campers: ${(unassigned ?? []).length}`);
  if (unassigned && unassigned.length > 0) {
    console.warn(
      `Flagged unassigned LG IDs: ${unassigned.map((c) => c.lg_id).join(", ")}`,
    );
  }
}

const isEntrypoint =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  main().catch((err: unknown) => {
    console.error(
      "Unexpected error:",
      err instanceof Error ? err.message : String(err),
    );
    process.exit(1);
  });
}
