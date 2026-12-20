/**
 * Seeds the 4 starting Wordle words (3 daily + bonus) ([12] IT-12-BE-01 / IT-209).
 *
 * Idempotent: rows are upserted on (kind, day) with ignoreDuplicates, so
 * running it again adds nothing and keeps any edits an Admin made since.
 *
 * Usage: node scripts/seed-wordle.ts [--dry-run]
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";

export type WordleKind = "daily" | "bonus";

export interface WordleWordSeed {
  kind: WordleKind;
  /** 1-3 for daily words, null for the bonus word. */
  day: number | null;
  /** As players read it, with spaces between words, e.g. "SEE YOU AT CU". */
  phrase: string;
  hint: string | null;
  opens_at: string;
  closes_at: string;
}

export interface WordleWordRow {
  kind: WordleKind;
  day: number | null;
  answer: string;
  pattern: Array<number>;
  hint: string | null;
  opens_at: string;
  closes_at: string;
}

/**
 * Wordle runs on camp Days 1-3 (22-24 December 2026, Bangkok time). Each daily
 * word opens at 18:00 and closes at 23:59 of the same day (closes_at is
 * exclusive).
 */
function campDay(day: number): Pick<WordleWordSeed, "opens_at" | "closes_at"> {
  const date = `2026-12-${String(21 + day).padStart(2, "0")}`;
  return {
    opens_at: `${date}T18:00:00+07:00`,
    closes_at: `${date}T23:59:00+07:00`,
  };
}

export const WORDLE_WORD_SEEDS: ReadonlyArray<WordleWordSeed> = [
  { kind: "daily", day: 1, phrase: "ADMISSION", hint: null, ...campDay(1) },
  { kind: "daily", day: 2, phrase: "SIXSEVEN", hint: null, ...campDay(2) },
  { kind: "daily", day: 3, phrase: "SEE YOU AT CU", hint: null, ...campDay(3) },
  {
    kind: "bonus",
    day: null,
    phrase: "ITIM SKIBIDI",
    hint: null,
    opens_at: campDay(1).opens_at,
    // Unlocked by a correct Day 3 answer; closes with Day 3.
    closes_at: campDay(3).closes_at,
  },
];

const PHRASE_PATTERN = /^[A-Z]+( [A-Z]+)*$/;
const MAX_ANSWER = 32;
const MAX_WORDS = 8;
const MAX_HINT = 300;

/** "SEE YOU AT CU" -> { answer: "SEEYOUATCU", pattern: [3, 3, 2, 2] }. */
export function phraseToAnswer(phrase: string): {
  answer: string;
  pattern: Array<number>;
} {
  const words = phrase.trim().split(/\s+/);
  return { answer: words.join(""), pattern: words.map((w) => w.length) };
}

export function validateWordleSeedData(seeds: ReadonlyArray<WordleWordSeed>): {
  rows: Array<WordleWordRow>;
  errors: Array<string>;
} {
  const rows: Array<WordleWordRow> = [];
  const errors: Array<string> = [];
  const seenSlots = new Set<string>();

  for (const [idx, seed] of seeds.entries()) {
    const label = `words[${idx}]`;
    const before = errors.length;

    if (seed.kind === "daily") {
      if (!Number.isInteger(seed.day) || seed.day! < 1 || seed.day! > 3) {
        errors.push(`${label}: a daily word needs day 1-3.`);
      }
    } else if (seed.kind === "bonus") {
      if (seed.day !== null)
        errors.push(`${label}: the bonus word has no day.`);
    } else {
      errors.push(`${label}: kind must be "daily" or "bonus".`);
    }

    const slot = `${seed.kind}:${seed.day ?? "-"}`;
    if (seenSlots.has(slot)) errors.push(`${label}: duplicate ${slot}.`);
    seenSlots.add(slot);

    if (!PHRASE_PATTERN.test(seed.phrase)) {
      errors.push(
        `${label}: phrase must be uppercase A-Z words separated by single spaces.`,
      );
    }
    const { answer, pattern } = phraseToAnswer(seed.phrase);
    if (answer.length > MAX_ANSWER) {
      errors.push(`${label}: answer is longer than ${MAX_ANSWER} letters.`);
    }
    if (pattern.length > MAX_WORDS) {
      errors.push(`${label}: more than ${MAX_WORDS} words.`);
    }

    if (
      seed.hint !== null &&
      (!seed.hint.trim() || seed.hint.length > MAX_HINT)
    ) {
      errors.push(`${label}: hint must be null or 1-${MAX_HINT} characters.`);
    }

    const opens = Date.parse(seed.opens_at);
    const closes = Date.parse(seed.closes_at);
    if (Number.isNaN(opens) || Number.isNaN(closes) || opens >= closes) {
      errors.push(`${label}: opens_at must be a valid time before closes_at.`);
    }

    if (errors.length === before) {
      rows.push({
        kind: seed.kind,
        day: seed.day,
        answer,
        pattern,
        hint: seed.hint,
        opens_at: seed.opens_at,
        closes_at: seed.closes_at,
      });
    }
  }

  if (!seeds.some((s) => s.kind === "bonus")) {
    errors.push("The seed needs one bonus word.");
  }

  return { rows, errors };
}

function loadEnvFile(filePath: string): void {
  if (!existsSync(filePath)) return;
  for (const rawLine of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export async function runSeedWordle(
  args: ReadonlyArray<string>,
): Promise<void> {
  const unknown = args.filter((a) => a !== "--dry-run");
  if (unknown.length > 0) {
    throw new Error(
      `Unknown argument "${unknown[0]}". Usage: node scripts/seed-wordle.ts [--dry-run]`,
    );
  }

  const { rows, errors } = validateWordleSeedData(WORDLE_WORD_SEEDS);
  if (errors.length > 0) {
    throw new Error(`Invalid Wordle seed data:\n- ${errors.join("\n- ")}`);
  }

  if (args.includes("--dry-run")) {
    for (const r of rows) {
      console.log(
        `${r.kind === "bonus" ? "Bonus" : `Day ${r.day}`}: ${r.answer} [${r.pattern.join(",")}]`,
      );
    }
    return;
  }

  loadEnvFile(resolve(process.cwd(), ".env.local"));
  loadEnvFile(resolve(process.cwd(), ".env"));
  const supabaseUrl =
    process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) and/or SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await supabase
    .from("wordle_words")
    .upsert(rows, { onConflict: "kind,day", ignoreDuplicates: true });
  if (error) {
    throw new Error(`Failed to upsert wordle_words: ${error.message}`);
  }

  console.log(`Seeded ${rows.length} Wordle words (existing rows kept).`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  runSeedWordle(process.argv.slice(2)).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
