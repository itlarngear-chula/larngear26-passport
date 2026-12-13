import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";

export interface FaqCategorySeed {
  id: string;
  name: string;
  sort_order: number;
}

export interface FaqItemSeed {
  id: string;
  category_id: string;
  question: string;
  answer: string;
  sort_order: number;
  is_published: boolean;
}

export interface FaqSeedValidationResult {
  categories: Array<FaqCategorySeed>;
  faqs: Array<FaqItemSeed>;
  errors: Array<string>;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_CATEGORY_NAME = 100;
const MAX_QUESTION_LEN = 300;
const MAX_ANSWER_LEN = 5000;
const DEFAULT_SEED_PATH = "data/faq-seed.json";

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

export function validateFaqSeedData(raw: unknown): FaqSeedValidationResult {
  const errors: Array<string> = [];
  const categories: Array<FaqCategorySeed> = [];
  const faqs: Array<FaqItemSeed> = [];

  if (typeof raw !== "object" || raw === null) {
    return {
      categories,
      faqs,
      errors: ["Seed JSON root must be an object with categories and faqs."],
    };
  }

  const record = raw as { categories?: unknown; faqs?: unknown };
  if (!Array.isArray(record.categories)) {
    errors.push('Missing or invalid "categories" array.');
  }
  if (!Array.isArray(record.faqs)) {
    errors.push('Missing or invalid "faqs" array.');
  }
  if (errors.length > 0) {
    return { categories, faqs, errors };
  }

  const seenCategoryIds = new Set<string>();
  const seenCategoryNames = new Set<string>();

  for (const [idx, item] of (record.categories as Array<unknown>).entries()) {
    const label = `categories[${idx}]`;
    if (typeof item !== "object" || item === null) {
      errors.push(`${label}: must be an object.`);
      continue;
    }
    const c = item as Record<string, unknown>;
    const id = typeof c.id === "string" ? c.id.trim() : "";
    const name = typeof c.name === "string" ? c.name.trim() : "";
    const sortOrder =
      typeof c.sort_order === "number" &&
      Number.isInteger(c.sort_order) &&
      c.sort_order >= 0
        ? c.sort_order
        : null;

    if (!UUID_PATTERN.test(id)) {
      errors.push(`${label}: invalid UUID "${id}".`);
    } else if (seenCategoryIds.has(id.toLowerCase())) {
      errors.push(`${label}: duplicate category id "${id}".`);
    }

    if (!name) {
      errors.push(`${label}: name must not be empty.`);
    } else if (name.length > MAX_CATEGORY_NAME) {
      errors.push(
        `${label}: name exceeds ${MAX_CATEGORY_NAME} characters (${name.length}).`,
      );
    } else if (seenCategoryNames.has(name.toLowerCase())) {
      errors.push(`${label}: duplicate category name "${name}".`);
    }

    if (sortOrder === null) {
      errors.push(`${label}: sort_order must be a non-negative integer.`);
    }

    if (
      UUID_PATTERN.test(id) &&
      !seenCategoryIds.has(id.toLowerCase()) &&
      name &&
      name.length <= MAX_CATEGORY_NAME &&
      !seenCategoryNames.has(name.toLowerCase()) &&
      sortOrder !== null
    ) {
      seenCategoryIds.add(id.toLowerCase());
      seenCategoryNames.add(name.toLowerCase());
      categories.push({ id, name, sort_order: sortOrder });
    }
  }

  const seenFaqIds = new Set<string>();

  for (const [idx, item] of (record.faqs as Array<unknown>).entries()) {
    const label = `faqs[${idx}]`;
    if (typeof item !== "object" || item === null) {
      errors.push(`${label}: must be an object.`);
      continue;
    }
    const f = item as Record<string, unknown>;
    const id = typeof f.id === "string" ? f.id.trim() : "";
    const categoryId =
      typeof f.category_id === "string" ? f.category_id.trim() : "";
    const question = typeof f.question === "string" ? f.question.trim() : "";
    const answer = typeof f.answer === "string" ? f.answer.trim() : "";
    const sortOrder =
      typeof f.sort_order === "number" &&
      Number.isInteger(f.sort_order) &&
      f.sort_order >= 0
        ? f.sort_order
        : null;
    const isPublished =
      typeof f.is_published === "boolean" ? f.is_published : false;

    if (!UUID_PATTERN.test(id)) {
      errors.push(`${label}: invalid UUID "${id}".`);
    } else if (seenFaqIds.has(id.toLowerCase())) {
      errors.push(`${label}: duplicate faq id "${id}".`);
    }

    if (!UUID_PATTERN.test(categoryId)) {
      errors.push(`${label}: invalid category_id "${categoryId}".`);
    } else if (!seenCategoryIds.has(categoryId.toLowerCase())) {
      errors.push(`${label}: unknown category_id "${categoryId}".`);
    }

    if (!question) {
      errors.push(`${label}: question must not be empty.`);
    } else if (question.length > MAX_QUESTION_LEN) {
      errors.push(
        `${label}: question exceeds ${MAX_QUESTION_LEN} characters (${question.length}).`,
      );
    }

    if (!answer) {
      errors.push(`${label}: answer must not be empty.`);
    } else if (answer.length > MAX_ANSWER_LEN) {
      errors.push(
        `${label}: answer exceeds ${MAX_ANSWER_LEN} characters (${answer.length}).`,
      );
    }

    if (sortOrder === null) {
      errors.push(`${label}: sort_order must be a non-negative integer.`);
    }

    if (
      UUID_PATTERN.test(id) &&
      !seenFaqIds.has(id.toLowerCase()) &&
      UUID_PATTERN.test(categoryId) &&
      seenCategoryIds.has(categoryId.toLowerCase()) &&
      question &&
      question.length <= MAX_QUESTION_LEN &&
      answer &&
      answer.length <= MAX_ANSWER_LEN &&
      sortOrder !== null
    ) {
      seenFaqIds.add(id.toLowerCase());
      faqs.push({
        id,
        category_id: categoryId,
        question,
        answer,
        sort_order: sortOrder,
        is_published: isPublished,
      });
    }
  }

  return { categories, faqs, errors };
}

function printUsage(): void {
  console.log(
    [
      "Usage:",
      `  node scripts/seed-faq.ts [path-to-json] [--dry-run]`,
      "",
      `Default file: ${DEFAULT_SEED_PATH}`,
      "Required environment variables:",
      "  SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL)",
      "  SUPABASE_SERVICE_ROLE_KEY",
    ].join("\n"),
  );
}

export interface ParsedSeedCliArgs {
  help: boolean;
  dryRun: boolean;
  fileArg: string;
}

export function parseSeedCliArgs(
  args: ReadonlyArray<string>,
): { ok: true; value: ParsedSeedCliArgs } | { ok: false; error: string } {
  let help = false;
  let dryRun = false;
  let fileArg: string | null = null;

  for (const arg of args) {
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("-")) {
      return { ok: false, error: `Unknown flag "${arg}".` };
    } else if (fileArg !== null) {
      return {
        ok: false,
        error: `Unexpected extra argument "${arg}".`,
      };
    } else {
      fileArg = arg;
    }
  }

  return {
    ok: true,
    value: {
      help,
      dryRun,
      fileArg: fileArg ?? DEFAULT_SEED_PATH,
    },
  };
}

async function main(): Promise<void> {
  loadEnvFile(resolve(process.cwd(), ".env.local"));
  loadEnvFile(resolve(process.cwd(), ".env"));

  const parsedArgs = parseSeedCliArgs(process.argv.slice(2));
  if (!parsedArgs.ok) {
    console.error(`Error: ${parsedArgs.error}`);
    printUsage();
    process.exit(1);
  }

  if (parsedArgs.value.help) {
    printUsage();
    process.exit(0);
  }

  const { dryRun, fileArg } = parsedArgs.value;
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

  const { categories, faqs, errors } = validateFaqSeedData(parsed);
  if (errors.length > 0) {
    console.error("Validation failed:");
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  if (dryRun) {
    console.log("=== FAQ Seed Dry Run ===");
    console.log(`Seed file:  ${seedPath}`);
    console.log(`Categories: ${categories.length}`);
    console.log(`FAQs:       ${faqs.length}`);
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

  if (categories.length > 0) {
    const { error: catErr } = await supabase
      .from("faq_categories")
      .upsert(categories, { onConflict: "id", ignoreDuplicates: true });
    if (catErr) {
      console.error(`Error upserting faq_categories: ${catErr.message}`);
      process.exit(1);
    }
  }

  if (faqs.length > 0) {
    const { error: faqErr } = await supabase
      .from("faqs")
      .upsert(faqs, { onConflict: "id", ignoreDuplicates: true });
    if (faqErr) {
      console.error(`Error upserting faqs: ${faqErr.message}`);
      process.exit(1);
    }
  }

  console.log("=== FAQ Seed Summary ===");
  console.log(`Seed file:                    ${seedPath}`);
  console.log(`Categories processed (skip):  ${categories.length}`);
  console.log(`FAQs processed (skip):        ${faqs.length}`);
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
