import type { SupabaseClient } from "@supabase/supabase-js";
import { patternLength } from "./feedback";
import type { WordleFailure, WordleResult } from "./service";
import type {
  AdminUpdateWordleWordResponse,
  AdminWordleEditableField,
  AdminWordleHouseSummaryItem,
  AdminWordleSummaryResponse,
  AdminWordleWordItem,
  AdminWordleWordListResponse,
  WordleDayNumber,
} from "./types";

/**
 * Limits for Admin word edits. The total letter and word limits match the
 * wordle_words CHECK constraints; the per-word limit is the Admin panel's
 * (src/components/wordle/admin/wordle-admin-validation.ts), so a saved word
 * always fits the mobile board. The hint limit is counted in characters
 * (code points), as PostgreSQL's char_length does.
 */
export const ADMIN_WORDLE_RULES = {
  /** Raw `answer` string, spaces included, before normalization. */
  answerInputMax: 128,
  /** Letters after spaces are removed. Same cap as camper guesses. */
  answerLettersMax: 32,
  /** Letters in any one word, i.e. each entry in `pattern`. */
  answerWordLettersMax: 11,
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
  "confirmAnsweredEdit",
  "isPublished",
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
  if (words.some((w) => w.length > rules.answerWordLettersMax)) {
    return {
      ok: false,
      message: `each word of answer must have at most ${rules.answerWordLettersMax} letters.`,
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

/** A field that is null was left out (or, for the times, sent as null): keep it. */
export interface AdminWordUpdate {
  answer: string | null;
  pattern: Array<number> | null;
  hint: string | null;
  opensAt: string | null;
  closesAt: string | null;
  confirmAnsweredEdit: boolean;
  /** null when left out: keep the stored publish state. */
  isPublished: boolean | null;
}

/**
 * Every field is optional and one left out keeps its stored value. opensAt and
 * closesAt may also be null with the same meaning: the Admin panel sends null
 * for the bonus word, whose window it does not edit.
 */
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

  let answer: string | null = null;
  let pattern: Array<number> | null = null;
  if (input.answer !== undefined) {
    const normalized = normalizeAdminAnswer(input.answer);
    if (normalized.ok) {
      answer = normalized.answer;
      pattern = normalized.pattern;
    } else {
      details.answer = normalized.message;
    }
  }

  let hint: string | null = null;
  if (input.hint !== undefined) {
    const text = typeof input.hint === "string" ? input.hint.trim() : null;
    if (text === null) {
      details.hint = "hint must be a string.";
    } else if (text === "") {
      details.hint = "hint must not be blank.";
    } else if (UNSTORABLE.test(text)) {
      details.hint = "hint contains an unsupported character.";
    } else if ([...text].length > ADMIN_WORDLE_RULES.hintMax) {
      details.hint = `hint must be at most ${ADMIN_WORDLE_RULES.hintMax} characters.`;
    } else {
      hint = text;
    }
  }

  const readTime = (field: "opensAt" | "closesAt") => {
    const value = input[field];
    if (value === undefined || value === null) return null;
    if (
      typeof value !== "string" ||
      !TIMESTAMP.test(value) ||
      !Number.isFinite(Date.parse(value))
    ) {
      details[field] =
        `${field} must be null or an ISO 8601 timestamp with a timezone, e.g. 2026-12-22T18:00:00+07:00.`;
      return null;
    }
    return new Date(value).toISOString();
  };
  const opensAt = readTime("opensAt");
  const closesAt = readTime("closesAt");
  // With only one of the two, the database checks it against the stored other.
  if (opensAt && closesAt && Date.parse(opensAt) >= Date.parse(closesAt)) {
    details.closesAt = "closesAt must be after opensAt.";
  }

  if (
    input.confirmAnsweredEdit !== undefined &&
    typeof input.confirmAnsweredEdit !== "boolean"
  ) {
    details.confirmAnsweredEdit = "confirmAnsweredEdit must be a boolean.";
  }
  if (
    input.isPublished !== undefined &&
    typeof input.isPublished !== "boolean"
  ) {
    details.isPublished = "isPublished must be a boolean.";
  }

  if (Object.keys(details).length > 0) {
    return failure("VALIDATION_ERROR", details);
  }
  return {
    ok: true,
    value: {
      answer,
      pattern,
      hint,
      opensAt,
      closesAt,
      confirmAnsweredEdit: input.confirmAnsweredEdit === true,
      isPublished:
        typeof input.isPublished === "boolean" ? input.isPublished : null,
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
  answered_count: number;
  correct_count: number;
  is_published: boolean;
}

export interface AdminWordleHouseRow {
  house_id: string;
  house_name: string;
  house_color: string | null;
  members: number;
  campers_answered: number;
  days: Array<{ day: number; answered: number; correct: number }>;
  bonus_solves: number;
}

export type AdminWordPublishOutcome =
  | { status: "not_found" }
  | { status: "unchanged" | "updated"; word: AdminWordleWordRow };

export type AdminWordUpdateOutcome =
  | { status: "not_found" }
  | { status: "invalid_window" }
  | { status: "needs_confirmation"; answeredCount: number }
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
  /** Publish or unpublish one word, with an audit row. */
  setPublished(
    adminId: string,
    wordId: string,
    published: boolean,
  ): Promise<AdminWordPublishOutcome>;
  listHouseSummaries(): Promise<Array<AdminWordleHouseRow>>;
}

const WORD_COLUMNS =
  "id,kind,day,answer,pattern,hint,opens_at,closes_at,updated_at,updated_by,answered_count,correct_count,is_published";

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
        p_confirm_regrade: update.confirmAnsweredEdit,
      });
      if (error)
        throw new Error("Could not update Wordle word", { cause: error });
      return data as AdminWordUpdateOutcome;
    },

    async setPublished(adminId, wordId, published) {
      const { data, error } = await database.rpc("admin_set_wordle_published", {
        p_admin: adminId,
        p_word: wordId,
        p_published: published,
      });
      if (error)
        throw new Error("Could not publish Wordle word", { cause: error });
      return data as AdminWordPublishOutcome;
    },

    async listHouseSummaries() {
      const { data, error } = await database
        .from("admin_wordle_house_summary")
        .select(
          "house_id,house_name,house_color,members,campers_answered,days,bonus_solves",
        );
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

export function toAdminWord(row: AdminWordleWordRow): AdminWordleWordItem {
  const pattern = [...row.pattern];
  const isBonus = row.kind === "bonus";
  const day = isBonus ? null : (row.day as WordleDayNumber);
  return {
    id: row.id,
    slot: day === null ? "bonus" : `day${day}`,
    day,
    isBonus,
    answer: displayAnswer(row.answer, pattern),
    pattern,
    totalLength: patternLength(pattern),
    hint: row.hint ?? "",
    opensAt: iso(row.opens_at),
    closesAt: iso(row.closes_at),
    answeredCount: row.answered_count,
    correctCount: row.correct_count,
    updatedAt: iso(row.updated_at),
    updatedBy: row.updated_by,
    isPublished: row.is_published,
  };
}

/** Days 1-3 in order, then the bonus word. */
export async function listAdminWords(
  repo: AdminWordleRepository,
): Promise<AdminWordleWordListResponse> {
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
): Promise<WordleResult<AdminUpdateWordleWordResponse>> {
  const details: Details = {};
  if (!UUID.test(rawId)) details.id = "id must be a valid UUID.";
  const parsed = parseWordUpdate(body);
  if (!parsed.ok) Object.assign(details, parsed.details);
  if (Object.keys(details).length > 0 || !parsed.ok) {
    return failure("VALIDATION_ERROR", details);
  }

  const wordId = rawId.toLowerCase();
  const outcome = await repo.updateWord(adminId, wordId, parsed.value);
  let word: AdminWordleWordRow;
  let changedFields: Array<AdminWordleEditableField> = [];
  let regradedCount = 0;
  switch (outcome.status) {
    case "not_found":
      return failure("NOT_FOUND", {
        id: "No Day 1-3 or bonus word has this id.",
      });
    case "invalid_window":
      return failure("VALIDATION_ERROR", {
        closesAt: "closesAt must be after opensAt.",
      });
    case "needs_confirmation":
      return failure("WORD_ALREADY_ANSWERED", {
        answeredCount: String(outcome.answeredCount),
        confirmAnsweredEdit:
          "Campers have already answered this word. Send confirmAnsweredEdit: true to change the answer and regrade their answers.",
      });
    case "unchanged":
      word = outcome.word;
      break;
    case "updated":
      word = outcome.word;
      changedFields = [...outcome.changedFields];
      regradedCount = outcome.regradedCount;
      break;
  }

  // Publishing runs after the edit, so a word is never shown to campers
  // before the fields saved with it.
  const { isPublished } = parsed.value;
  if (isPublished !== null && isPublished !== word.is_published) {
    const published = await repo.setPublished(adminId, wordId, isPublished);
    if (published.status === "not_found") {
      return failure("NOT_FOUND", {
        id: "No Day 1-3 or bonus word has this id.",
      });
    }
    word = published.word;
    if (published.status === "updated") changedFields.push("isPublished");
  }

  return {
    ok: true,
    body: { word: toAdminWord(word), changedFields, regradedCount },
  };
}

export async function getAdminWordleSummary(
  repo: AdminWordleRepository,
): Promise<AdminWordleSummaryResponse> {
  const rows = await repo.listHouseSummaries();
  const houses: Array<AdminWordleHouseSummaryItem> = rows
    .map((row) => ({
      houseId: row.house_id,
      houseName: row.house_name,
      color: row.house_color,
      memberCount: row.members,
      days: row.days.map((d) => ({
        day: d.day as WordleDayNumber,
        answeredCount: d.answered,
        correctCount: d.correct,
      })),
      bonusSolves: row.bonus_solves,
    }))
    .sort(
      (a, b) =>
        a.houseName.localeCompare(b.houseName) ||
        a.houseId.localeCompare(b.houseId),
    );
  return {
    totalCampersAnswered: rows.reduce((n, row) => n + row.campers_answered, 0),
    totalBonusSolves: houses.reduce((n, house) => n + house.bonusSolves, 0),
    houses,
  };
}
