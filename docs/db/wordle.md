# Wordle Database Schema (`[12]` `IT-12-BE-01`)

- Migration: `supabase/migrations/20261219100000_wordle.sql`
- Seed script: `scripts/seed-wordle.ts` (`pnpm seed:wordle`)
- Admin views and edit function: `supabase/migrations/20261219100200_wordle_admin.sql` (`IT-12-BE-03`; API in [`docs/api/wordle.md`](../api/wordle.md#admin-endpoints-it-12-be-03))
- Tests: `supabase/tests/wordle.test.sql` and `supabase/tests/wordle_admin.test.sql` (pgTAP, `pnpm supabase test db`), `tests/wordle-seed.test.ts`

Wordle has 3 daily words (camp Days 1-3) and one bonus word. The schema still accepts `day` 1-4, but the game uses Days 1-3 only and the API ignores any Day 4 row. A camper gets one submission per daily word. The bonus word allows unlimited guesses, and only the first correct one is recorded as a solve.

## Access

All four tables have RLS enabled with no policies, and `anon` and `authenticated` have no privileges, so the answers cannot be read through the Supabase Data API. Campers sign in with the `lg_passport_session` cookie, not a Supabase JWT, so the API routes read and write as `service_role`. Camper-facing policies, if needed, belong to IT-12-BE-05.

---

## Tables

### `public.wordle_words`

The daily words and the bonus word.

| Column       | Type          | Constraints / Notes                                                                                            |
| ------------ | ------------- | -------------------------------------------------------------------------------------------------------------- |
| `id`         | `uuid`        | Primary key (`gen_random_uuid()`)                                                                              |
| `kind`       | `text`        | `NOT NULL`, `daily` or `bonus`                                                                                 |
| `day`        | `smallint`    | `1`-`4` when `kind = 'daily'`; `NULL` when `kind = 'bonus'`                                                    |
| `answer`     | `text`        | `NOT NULL`, uppercase `A-Z` only, no spaces, max 32 letters. "SEE YOU AT CU" is stored as `SEEYOUATCU`         |
| `pattern`    | `smallint[]`  | `NOT NULL`, word lengths in order, e.g. `{3,3,2,2}`. 1-8 positive values that add up to the length of `answer` |
| `hint`       | `text`        | Nullable; when set, non-blank and max 300 characters                                                           |
| `opens_at`   | `timestamptz` | `NOT NULL`, when campers can start answering                                                                   |
| `closes_at`  | `timestamptz` | `NOT NULL`, after `opens_at`; submissions are no longer accepted from this time                                |
| `updated_at` | `timestamptz` | `NOT NULL DEFAULT now()`, kept current by `trg_wordle_words_updated_at`                                        |
| `updated_by` | `uuid`        | Nullable, FK -> `public.admins(id) ON DELETE SET NULL`. Admin who last edited the word through the Admin API   |

**Constraints:**

- `uq_wordle_words_kind_day`: `UNIQUE NULLS NOT DISTINCT (kind, day)` allows one word per day and exactly one bonus word. The seed upserts on this key.
- `ck_wordle_words_kind_day`, `ck_wordle_words_pattern`, `ck_wordle_words_window`: the rules above. `pattern` is summed by the helper `public.wordle_pattern_total(smallint[])`.

### `public.wordle_submissions`

One answer per camper per daily word.

| Column         | Type          | Constraints / Notes                                                                             |
| -------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| `id`           | `uuid`        | Primary key (`gen_random_uuid()`)                                                               |
| `camper_id`    | `uuid`        | `NOT NULL`, FK -> `public.campers(id) ON DELETE CASCADE`                                        |
| `house_id`     | `uuid`        | `NOT NULL`, FK -> `public.houses(id) ON DELETE RESTRICT`. The camper's house at submission time |
| `word_id`      | `uuid`        | `NOT NULL`, FK -> `public.wordle_words(id) ON DELETE RESTRICT`. Must be a daily word            |
| `guess`        | `text`        | `NOT NULL`, uppercase `A-Z` only, max 32 letters                                                |
| `is_correct`   | `boolean`     | `NOT NULL`, set by the API when it checks the guess                                             |
| `submitted_at` | `timestamptz` | `NOT NULL DEFAULT now()`                                                                        |

**Constraints & indexes:**

- `uq_wordle_submissions_camper_word`: `UNIQUE (camper_id, word_id)`. A second submission for the same word fails with `23505`, even under concurrent requests.
- `trg_wordle_submissions_require_daily`: rejects a `word_id` that is the bonus word (`23514`).
- `idx_wordle_submissions_house_word`: `(house_id, word_id)` for house totals per word.
- `idx_wordle_submissions_word`: `(word_id)` for per-word counts.

### `public.wordle_bonus_guesses`

Every bonus guess. There is no limit on attempts.

| Column       | Type          | Constraints / Notes                                      |
| ------------ | ------------- | -------------------------------------------------------- |
| `id`         | `uuid`        | Primary key (`gen_random_uuid()`)                        |
| `camper_id`  | `uuid`        | `NOT NULL`, FK -> `public.campers(id) ON DELETE CASCADE` |
| `house_id`   | `uuid`        | `NOT NULL`, FK -> `public.houses(id) ON DELETE RESTRICT` |
| `guess`      | `text`        | `NOT NULL`, uppercase `A-Z` only, max 32 letters         |
| `is_correct` | `boolean`     | `NOT NULL`                                               |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()`                                 |

**Indexes:** `idx_wordle_bonus_guesses_camper_created` on `(camper_id, created_at)` for a camper's guess history.

### `public.wordle_bonus_solves`

A camper's first correct bonus guess.

| Column      | Type          | Constraints / Notes                                                                                                                                                |
| ----------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`        | `uuid`        | Primary key (`gen_random_uuid()`)                                                                                                                                  |
| `camper_id` | `uuid`        | `NOT NULL`, FK -> `public.campers(id) ON DELETE CASCADE`                                                                                                           |
| `house_id`  | `uuid`        | `NOT NULL`, FK -> `public.houses(id) ON DELETE RESTRICT`                                                                                                           |
| `guess_id`  | `uuid`        | `NOT NULL`. With `camper_id`, FK -> `public.wordle_bonus_guesses(id, camper_id) ON DELETE CASCADE`, so the guess must belong to the same camper. The correct guess |
| `solved_at` | `timestamptz` | `NOT NULL DEFAULT now()`                                                                                                                                           |

**Constraints & indexes:**

- `uq_wordle_bonus_solves_camper`: `UNIQUE (camper_id)`. Only the first solve counts; a later correct guess cannot add a second row.
- `uq_wordle_bonus_solves_guess`: `UNIQUE (guess_id)`.
- `idx_wordle_bonus_solves_house`: `(house_id)` for house totals.

---

## Views

### Admin views and `admin_update_wordle_word`

Admin only (`IT-12-BE-03`). `service_role` can `SELECT` the views and `EXECUTE` the function; `anon` and `authenticated` have no access. The views contain the answers.

- **`admin_wordle_words`**: the Day 1-3 words and the bonus word (a Day 4 row is left out), with `answered_count` and `correct_count`. For a daily word, these are its submissions and its correct submissions; for the bonus word, the campers with at least one guess and the campers who solved it.
- **`admin_wordle_house_summary`**: one row per house with `members`, `campers_answered` (members who answered at least one of Days 1-3, each counted once), `days` (jsonb, Days 1-3: `answered`, `correct`) and `bonus_solves`. Counts use active campers by their current house, the same roster Gear recalculation uses.
- **`admin_update_wordle_word(p_admin, p_word, p_answer, p_pattern, p_hint, p_opens_at, p_closes_at, p_confirm_regrade)`**: a `NULL` argument keeps the stored value (`p_answer` and `p_pattern` go together). In one transaction, it locks the word, checks the resulting window, applies the edit rule (new letters on a word with answers need `p_confirm_regrade`), updates the row and `updated_by`, regrades `wordle_submissions.is_correct` (daily) or `wordle_bonus_guesses.is_correct` plus rebuilt `wordle_bonus_solves` (bonus), and writes the `wordle.words.update` row in `admin_audit_log`. Returns `jsonb` with `status` set to `not_found`, `invalid_window`, `needs_confirmation`, `unchanged` or `updated`.

---

## Seed

`pnpm seed:wordle` upserts the 4 starting words on `(kind, day)` with `ignoreDuplicates`, so running it again adds nothing and keeps changes an Admin made. `--dry-run` prints the words without touching the database. It needs `SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`) and `SUPABASE_SERVICE_ROLE_KEY`.

| Slot  | Answer        | Pattern     | Open (Bangkok time)               |
| ----- | ------------- | ----------- | --------------------------------- |
| Day 1 | `ADMISSION`   | `{9}`       | 22 Dec 2026 18:00 to 23:59        |
| Day 2 | `SIXSEVEN`    | `{8}`       | 23 Dec 2026 18:00 to 23:59        |
| Day 3 | `SEEYOUATCU`  | `{3,3,2,2}` | 24 Dec 2026 18:00 to 23:59        |
| Bonus | `ITIMSKIBIDI` | `{4,7}`     | 22 Dec 2026 18:00 to 24 Dec 23:59 |

Hints are empty for now. Edit `WORDLE_WORD_SEEDS` before the first seed, or update the rows afterwards; re-running the seed does not overwrite existing rows.
