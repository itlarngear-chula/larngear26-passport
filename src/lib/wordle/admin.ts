import type { SupabaseClient } from "@supabase/supabase-js";
import { patternLength } from "./feedback";
import { GEAR_DAYS, type WordleFailure, type WordleResult } from "./service";
import type {
  AdminWordleEditableField,
  AdminWordleHouseSummary,
  AdminWordleSummaryResponse,
  AdminWordleWord,
  AdminWordleWordsResponse,
  UpdateAdminWordleWordResponse,
  WordleDayNumber,
} from "./types";

/**
 * Limits for Admin word edits. The letter and word limits match the
 * wordle_words CHECK constraints; the hint limit is counted in characters
 * (code points), as PostgreSQL's char_length does.
 */
export const ADMIN_WORDLE_RULES = {
  /** Raw `answer` string, spaces included, before normalization. */
  answerInputMax: 128,
  /** Letters after spaces are removed. Same cap as camper guesses. */
  answerLettersMax: 64,
  /** Words in the answer, i.e. entries in `pattern`. */
  answerWordsMax: 8,
  hintMax: 300,
  /** Admin PUT bodies; a 300-character Thai hint alone is ~900 bytes. */
  bodyMaxBytes: 4 * 1024,
} as const;

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
/** ISO 8601 with an explicit offset, so "18:00" can never mean server-local time. */
const TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})$/;
// PostgreSQL text cannot store NUL or unpaired surrogates.
const UNSTORABLE = /\0|\p{Surrogate}/u;
const UPDATE_FIELDS = [
  "answer",
  "hint",
  "opensAt",
  "closesAt",
  "confirmRegrade",
] as const;

type Details = Record<string, string>;

function failure(
  code: WordleFailure["code"],
  details?: Details,
): WordleFailure {
  return { ok: false, code, details };
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

/**
 * "itim  Skibidi " -> { answer: "ITIMSKIBIDI", pattern: [4, 7] }.
 * Only ASCII letters and the space character are accepted; runs of spaces
 * count as one separator and leading/trailing spaces are ignored.
 */
export function normalizeAdminAnswer(
  raw: unknown,
):
  | { ok: true; answer: string; pattern: Array<number> }
  | { ok: false; message: string } {
  const rules = ADMIN_WORDLE_RULES;
  if (typeof raw !== "string") {
    return { ok: false, message: "answer must be a string." };
  }
  if (raw.length > rules.answerInputMax) {
    return {
      ok: false,
      message: `answer must be at most ${rules.answerInputMax} characters including spaces.`,
    };
  }
  if (!/^[A-Za-z ]*$/.test(raw)) {
    return {
      ok: false,
      message: "answer may contain only letters A-Z and spaces.",
    };
  }
  const words = raw.trim().split(/ +/).filter(Boolean);
  if (words.length === 0) {
    return { ok: false, message: "answer must contain at least one letter." };
  }
  if (words.length > rules.answerWordsMax) {
    return {
      ok: false,
      message: `answer must have at most ${rules.answerWordsMax} words.`,
    };
  }
  const answer = words.join("").toUpperCase();
  if (answer.length > rules.answerLettersMax) {
    return {
      ok: false,
      message: `answer must have at most ${rules.answerLettersMax} letters (spaces not counted).`,
    };
  }
  return { ok: true, answer, pattern: words.map((w) => w.length) };
}

/** Stored letters back to the form an Admin types: "ITIMSKIBIDI", [4,7] -> "ITIM SKIBIDI". */
export function displayAnswer(
  answer: string,
  pattern: ReadonlyArray<number>,
): string {
  const words: Array<string> = [];
  let at = 0;
  for (const n of pattern) {
    words.push(answer.slice(at, at + n));
    at += n;
  }
  return words.join(" ");
}

export interface AdminWordUpdate {
  answer: string;
  pattern: Array<number>;
  hint: string | null;
  opensAt: string;
  closesAt: string;
  confirmRegrade: boolean;
}

/** PUT replaces every editable field, so all four are required. */
export function parseWordUpdate(
  body: unknown,
): { ok: true; value: AdminWordUpdate } | WordleFailure {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return failure("VALIDATION_ERROR", {
      _body: "Request body must be a JSON object.",
    });
  }
  const input = body as Record<string, unknown>;
  const details: Details = {};

  for (const key of Object.keys(input)) {
    if (!(UPDATE_FIELDS as ReadonlyArray<string>).includes(key)) {
      details[key] = `Field "${key}" is not supported.`;
    }
  }

  const normalized = normalizeAdminAnswer(input.answer);
  if (!normalized.ok) details.answer = normalized.message;

  let hint: string | null = null;
  if (!("hint" in input)) {
    details.hint = "hint is required (use null for no hint).";
  } else if (input.hint !== null && typeof input.hint !== "string") {
    details.hint = "hint must be a string or null.";
  } else if (typeof input.hint === "string") {
    const text = input.hint.trim();
    if (UNSTORABLE.test(text)) {
      details.hint = "hint contains an unsupported character.";
    } else if ([...text].length > ADMIN_WORDLE_RULES.hintMax) {
      details.hint = `hint must be at most ${ADMIN_WORDLE_RULES.hintMax} characters.`;
    } else {
      hint = text === "" ? null : text;
    }
  }

  const readTime = (field: "opensAt" | "closesAt") => {
    const value = input[field];
    if (
      typeof value !== "string" ||
      !TIMESTAMP.test(value) ||
      !Number.isFinite(Date.parse(value))
    ) {
      details[field] =
        `${field} must be an ISO 8601 timestamp with a timezone, e.g. 2026-12-22T18:00:00+07:00.`;
      return null;
    }
    return new Date(value).toISOString();
  };
  const opensAt = readTime("opensAt");
  const closesAt = readTime("closesAt");
  if (opensAt && closesAt && Date.parse(opensAt) >= Date.parse(closesAt)) {
    details.closesAt = "closesAt must be after opensAt.";
  }

  if ("confirmRegrade" in input && typeof input.confirmRegrade !== "boolean") {
    details.confirmRegrade = "confirmRegrade must be a boolean.";
  }

  if (Object.keys(details).length > 0 || !normalized.ok) {
    return failure("VALIDATION_ERROR", details);
  }
  return {
    ok: true,
    value: {
      answer: normalized.answer,
      pattern: normalized.pattern,
      hint,
      opensAt: opensAt as string,
      closesAt: closesAt as string,
      confirmRegrade: input.confirmRegrade === true,
    },
  };
}

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------

/** A row of public.admin_wordle_words. Holds the secret answer: Admin only. */
export interface AdminWordleWordRow {
  id: string;
  kind: "daily" | "bonus";
  day: number | null;
  answer: string;
  pattern: Array<number>;
  hint: string | null;
  opens_at: string;
  closes_at: string;
  updated_at: string;
  updated_by: string | null;
  answer_count: number;
}

export interface AdminWordleHouseRow {
  house_id: string;
  house_name: string;
  house_color: string | null;
  members: number;
  days: Array<{ day: number; answered: number; correct: number }>;
  bonus_solves: number;
}

export type AdminWordUpdateOutcome =
  | { status: "not_found" }
  | { status: "needs_confirmation"; answerCount: number }
  | { status: "unchanged"; word: AdminWordleWordRow }
  | {
      status: "updated";
      word: AdminWordleWordRow;
      changedFields: Array<AdminWordleEditableField>;
      regradedCount: number;
    };

export interface AdminWordleRepository {
  listWords(): Promise<Array<AdminWordleWordRow>>;
  /** Lock, rule check, update, regrade and audit in one transaction. */
  updateWord(
    adminId: string,
    wordId: string,
    update: AdminWordUpdate,
  ): Promise<AdminWordUpdateOutcome>;
  listHouseSummaries(): Promise<Array<AdminWordleHouseRow>>;
}

const WORD_COLUMNS =
  "id,kind,day,answer,pattern,hint,opens_at,closes_at,updated_at,updated_by,answer_count";

export function createSupabaseAdminWordleRepository(
  database: SupabaseClient,
): AdminWordleRepository {
  return {
    async listWords() {
      const { data, error } = await database
        .from("admin_wordle_words")
        .select(WORD_COLUMNS);
      if (error)
        throw new Error("Could not list Wordle words", { cause: error });
      return (data ?? []) as Array<AdminWordleWordRow>;
    },

    async updateWord(adminId, wordId, update) {
      const { data, error } = await database.rpc("admin_update_wordle_word", {
        p_admin: adminId,
        p_word: wordId,
        p_answer: update.answer,
        p_pattern: update.pattern,
        p_hint: update.hint,
        p_opens_at: update.opensAt,
        p_closes_at: update.closesAt,
        p_confirm_regrade: update.confirmRegrade,
      });
      if (error)
        throw new Error("Could not update Wordle word", { cause: error });
      return data as AdminWordUpdateOutcome;
    },

    async listHouseSummaries() {
      const { data, error } = await database
        .from("admin_wordle_house_summary")
        .select("house_id,house_name,house_color,members,days,bonus_solves");
      if (error)
        throw new Error("Could not read Wordle summary", { cause: error });
      return (data ?? []) as Array<AdminWordleHouseRow>;
    },
  };
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

function iso(value: string): string {
  return new Date(value).toISOString();
}

export function toAdminWord(row: AdminWordleWordRow): AdminWordleWord {
  const pattern = [...row.pattern];
  return {
    id: row.id,
    kind: row.kind,
    day: row.kind === "daily" ? (row.day as WordleDayNumber) : null,
    answer: displayAnswer(row.answer, pattern),
    pattern,
    totalLength: patternLength(pattern),
    hint: row.hint,
    opensAt: iso(row.opens_at),
    closesAt: iso(row.closes_at),
    awardsGear: row.kind === "daily" && GEAR_DAYS.has(row.day as number),
    answerCount: row.answer_count,
    updatedAt: iso(row.updated_at),
    updatedBy: row.updated_by,
  };
}

/** Days 1-3 in order, then the bonus word. */
export async function listAdminWords(
  repo: AdminWordleRepository,
): Promise<AdminWordleWordsResponse> {
  const rows = await repo.listWords();
  const rank = (row: AdminWordleWordRow) =>
    row.kind === "bonus" ? Number.MAX_SAFE_INTEGER : (row.day ?? 0);
  return {
    words: [...rows].sort((a, b) => rank(a) - rank(b)).map(toAdminWord),
  };
}

export async function updateAdminWord(
  repo: AdminWordleRepository,
  adminId: string,
  rawId: string,
  body: unknown,
): Promise<WordleResult<UpdateAdminWordleWordResponse>> {
  const details: Details = {};
  if (!UUID.test(rawId)) details.id = "id must be a valid UUID.";
  const parsed = parseWordUpdate(body);
  if (!parsed.ok) Object.assign(details, parsed.details);
  if (Object.keys(details).length > 0 || !parsed.ok) {
    return failure("VALIDATION_ERROR", details);
  }

  const outcome = await repo.updateWord(
    adminId,
    rawId.toLowerCase(),
    parsed.value,
  );
  switch (outcome.status) {
    case "not_found":
      return failure("NOT_FOUND", {
        id: "No Day 1-3 or bonus word has this id.",
      });
    case "needs_confirmation":
      return failure("WORD_HAS_ANSWERS", {
        answerCount: String(outcome.answerCount),
        confirmRegrade:
          "Campers have already answered this word. Send confirmRegrade: true to change the answer and regrade their answers.",
      });
    case "unchanged":
      return {
        ok: true,
        body: {
          word: toAdminWord(outcome.word),
          changedFields: [],
          regradedCount: 0,
        },
      };
    case "updated":
      return {
        ok: true,
        body: {
          word: toAdminWord(outcome.word),
          changedFields: outcome.changedFields,
          regradedCount: outcome.regradedCount,
        },
      };
  }
}

export async function getAdminWordleSummary(
  repo: AdminWordleRepository,
  now: Date,
): Promise<AdminWordleSummaryResponse> {
  const rows = await repo.listHouseSummaries();
  const houses: Array<AdminWordleHouseSummary> = rows
    .map((row) => ({
      houseId: row.house_id,
      name: row.house_name,
      color: row.house_color,
      members: row.members,
      days: row.days.map((d) => ({
        day: d.day as WordleDayNumber,
        answered: d.answered,
        correct: d.correct,
      })),
      bonusSolves: row.bonus_solves,
    }))
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name) || a.houseId.localeCompare(b.houseId),
    );
  return { generatedAt: now.toISOString(), houses };
}
