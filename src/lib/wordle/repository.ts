import type { SupabaseClient } from "@supabase/supabase-js";
import { consumeLoginAttempt } from "@/lib/auth/login-request";

export interface WordleWordRow {
  id: string;
  kind: "daily" | "bonus";
  day: number | null;
  /** Secret. Never copy into a response before the camper has solved it. */
  answer: string;
  pattern: Array<number>;
  hint: string | null;
  opens_at: string;
  closes_at: string;
}

export interface WordleSubmissionRow {
  word_id: string;
  guess: string;
  is_correct: boolean;
  submitted_at: string;
}

export interface WordleBonusGuessRow {
  id: string;
  guess: string;
  is_correct: boolean;
  created_at: string;
}

export type InsertResult<T> =
  ({ status: "inserted" } & T) | { status: "duplicate" };

export interface WordleRepository {
  listWords(): Promise<Array<WordleWordRow>>;
  findDailyWord(day: number): Promise<WordleWordRow | null>;
  findBonusWord(): Promise<WordleWordRow | null>;
  listSubmissions(camperId: string): Promise<Array<WordleSubmissionRow>>;
  findSubmission(
    camperId: string,
    wordId: string,
  ): Promise<WordleSubmissionRow | null>;
  /** Atomic: the (camper_id, word_id) unique key turns a second insert into `duplicate`. */
  insertSubmission(input: {
    camperId: string;
    houseId: string;
    wordId: string;
    guess: string;
    isCorrect: boolean;
  }): Promise<InsertResult<{ submittedAt: string }>>;
  listBonusGuesses(camperId: string): Promise<Array<WordleBonusGuessRow>>;
  findBonusSolvedAt(camperId: string): Promise<string | null>;
  insertBonusGuess(input: {
    camperId: string;
    houseId: string;
    guess: string;
    isCorrect: boolean;
  }): Promise<{ id: string; createdAt: string }>;
  /** Atomic: the camper_id unique key keeps only the first solve. */
  recordBonusSolve(input: {
    camperId: string;
    houseId: string;
    guessId: string;
  }): Promise<InsertResult<{ solvedAt: string }>>;
  /** Returns seconds to wait, or 0 when the attempt is allowed. */
  consumeRateLimit(
    bucket: string,
    maxAttempts: number,
    windowSeconds: number,
  ): Promise<number>;
}

const WORD_COLUMNS = "id,kind,day,answer,pattern,hint,opens_at,closes_at";
/** Campers only ever see published words; drafts stay with the Admins. */
const PUBLISHED = "is_published";
const UNIQUE_VIOLATION = "23505";

function fail(action: string, error: { message: string }): never {
  throw new Error(`Could not ${action}: ${error.message}`);
}

export function createSupabaseWordleRepository(
  database: SupabaseClient,
): WordleRepository {
  return {
    async listWords() {
      const { data, error } = await database
        .from("wordle_words")
        .select(WORD_COLUMNS)
        .eq(PUBLISHED, true)
        .order("day", { ascending: true, nullsFirst: false });
      if (error) fail("list Wordle words", error);
      return (data ?? []) as Array<WordleWordRow>;
    },

    async findDailyWord(day) {
      const { data, error } = await database
        .from("wordle_words")
        .select(WORD_COLUMNS)
        .eq("kind", "daily")
        .eq("day", day)
        .eq(PUBLISHED, true)
        .maybeSingle();
      if (error) fail("read Wordle word", error);
      return data as WordleWordRow | null;
    },

    async findBonusWord() {
      const { data, error } = await database
        .from("wordle_words")
        .select(WORD_COLUMNS)
        .eq("kind", "bonus")
        .eq(PUBLISHED, true)
        .maybeSingle();
      if (error) fail("read Wordle bonus word", error);
      return data as WordleWordRow | null;
    },

    async listSubmissions(camperId) {
      const { data, error } = await database
        .from("wordle_submissions")
        .select("word_id,guess,is_correct,submitted_at")
        .eq("camper_id", camperId);
      if (error) fail("list Wordle submissions", error);
      return (data ?? []) as Array<WordleSubmissionRow>;
    },

    async findSubmission(camperId, wordId) {
      const { data, error } = await database
        .from("wordle_submissions")
        .select("word_id,guess,is_correct,submitted_at")
        .eq("camper_id", camperId)
        .eq("word_id", wordId)
        .maybeSingle();
      if (error) fail("read Wordle submission", error);
      return data as WordleSubmissionRow | null;
    },

    async insertSubmission({ camperId, houseId, wordId, guess, isCorrect }) {
      const { data, error } = await database
        .from("wordle_submissions")
        .insert({
          camper_id: camperId,
          house_id: houseId,
          word_id: wordId,
          guess,
          is_correct: isCorrect,
        })
        .select("submitted_at")
        .single();
      if (error?.code === UNIQUE_VIOLATION) return { status: "duplicate" };
      if (error) fail("save Wordle submission", error);
      return { status: "inserted", submittedAt: data.submitted_at as string };
    },

    async listBonusGuesses(camperId) {
      const { data, error } = await database
        .from("wordle_bonus_guesses")
        .select("id,guess,is_correct,created_at")
        .eq("camper_id", camperId)
        .order("created_at", { ascending: true });
      if (error) fail("list Wordle bonus guesses", error);
      return (data ?? []) as Array<WordleBonusGuessRow>;
    },

    async findBonusSolvedAt(camperId) {
      const { data, error } = await database
        .from("wordle_bonus_solves")
        .select("solved_at")
        .eq("camper_id", camperId)
        .maybeSingle();
      if (error) fail("read Wordle bonus solve", error);
      return (data?.solved_at as string | undefined) ?? null;
    },

    async insertBonusGuess({ camperId, houseId, guess, isCorrect }) {
      const { data, error } = await database
        .from("wordle_bonus_guesses")
        .insert({
          camper_id: camperId,
          house_id: houseId,
          guess,
          is_correct: isCorrect,
        })
        .select("id,created_at")
        .single();
      if (error) fail("save Wordle bonus guess", error);
      return { id: data.id as string, createdAt: data.created_at as string };
    },

    async recordBonusSolve({ camperId, houseId, guessId }) {
      const { data, error } = await database
        .from("wordle_bonus_solves")
        .upsert(
          { camper_id: camperId, house_id: houseId, guess_id: guessId },
          { onConflict: "camper_id", ignoreDuplicates: true },
        )
        .select("solved_at");
      if (error) fail("record Wordle bonus solve", error);
      const row = data?.[0];
      return row
        ? { status: "inserted", solvedAt: row.solved_at as string }
        : { status: "duplicate" };
    },

    async consumeRateLimit(bucket, maxAttempts, windowSeconds) {
      return consumeLoginAttempt(database, bucket, maxAttempts, windowSeconds);
    },
  };
}
